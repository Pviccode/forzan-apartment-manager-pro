// This file is your app's booking service layer. Ideally, you React components shouldn't communicate directly with Supabase.
// Instead it should make use of these service functions. So, the job of this file is to handle: database communication with Supabase,
// converting data formats, booking CRUD operations, payment insertion, conflict detection etc.
import { supabase } from "./supabase";
import { getBookingType } from "../config/bookingTypes";
import { calculateNights, datesOverlap, dateToLocalString } from "../utils/dates";
import { rangesOverlap } from "./closureService";
import { getAmountPaid, getOutstandingBalance } from "../utils/bookingHelpers";
import { formatCurrency } from "../utils/currency";
import { bookingWriteFailure } from "./bookingErrors";

// ---- Converters ----
// These functions handle data transformation between JavaScript camelCase and database snake_case
const toSnake = (b) => {
  return {
    guest_name: b.guestName,
    guest_phone: b.guestPhone || '',
    booking_type_key: b.typeKey,
    sections: b.sections,
    is_partial: b.isPartial,
    bed_count: b.bedCount,
    check_in: b.checkIn,
    check_out: b.checkOut,
    nights: b.nights,
    total_amount: b.totalAmount,
    notes: b.notes || '',
  }
};

const paymentToCamel = (p) => {
  return {
    id: p.id,
    bookingId: p.booking_id,
    amount: Number(p.amount),
    paymentType: p.payment_type,  // 'full' | 'deposit' | 'additional' | 'final'
    recordedAt: p.recorded_at
  };
};

const toCamel = (row) => {
  return {
    id: row.id,
    guestName: row.guest_name,
    guestPhone: row.guest_phone,
    typeKey: row.booking_type_key,
    sections: row.sections,
    isPartial: row.is_partial,
    bedCount: row.bed_count,
    checkIn: row.check_in,
    checkOut: row.check_out,
    nights: row.nights,
    totalAmount: Number(row.total_amount),
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    payments: (row.payments || [])
      .map((p) => paymentToCamel(p))
      .sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt)),  // sort payments by date. Newest payments first
  };
};

// ---- Read Operations ----
// This function fetches all bookings + their payments, sorted by newest bookings first
export const getAllBookings = async () => {
  const { data, error } = await supabase
    .from('bookings')
    .select('*, payments(*)')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('getAllBookings:', error);
    return [];
  }
  return data.map((row) => toCamel(row));
};

// This function fetches a particular booking instead of an array of bookings
export const getBookingById = async (id) => {
  const { data, error } = await supabase
    .from('bookings')
    .select('*, payments(*)')
    .eq('id', id)  // Tells supabase only look for rows where the value in the id column matches the id being searched for
    .single()  // Tells supabase: expect exactly one row
  
  if (error) return null;
  return toCamel(data);
};

// ---- Create Operations ----
// This function creates a new booking
export const createBooking = async (data) => {
  const bookingType = getBookingType(data.typeKey);
  if (!bookingType) return { success: false, error: 'Invalid booking type' }

  const nights = calculateNights(data.checkIn, data.checkOut);
  // Amounts must already be real numbers: no parsing of strings, so "100abc" or "1,000" are rejected, not truncated.
  const totalAmount = data.totalAmount;
  const initPayment = data.initialPayment;

  // Business rule: every new booking must have a valid total and an initial payment greater than ₦0 and no greater
  // than the total. Checked here as well as in the form, before any database request is made.
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    return { success: false, error: 'Please enter a valid total amount.' };
  }
  if (!Number.isFinite(initPayment) || initPayment <= 0) {
    return { success: false, error: 'Initial payment is required: enter an amount greater than ₦0.' };
  }
  if (initPayment > totalAmount) {
    return { success: false, error: 'Initial payment cannot exceed the total amount.' };
  }

  const { data: row, error } = await supabase
    .from('bookings')
    .insert(toSnake({
      guestName: data.guestName.trim(),
      guestPhone: (data.guestPhone || '').trim(),
      typeKey: data.typeKey,
      sections: bookingType?.sections,
      isPartial: bookingType?.isPartial,
      bedCount: bookingType?.bedCount,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      nights,
      totalAmount,
      notes: (data.notes || '').trim(),
    }))
    .select()
    .single()

  // A rejected booking (e.g. an overlap caught by the database) returns here, before any payment is recorded
  if (error) return bookingWriteFailure(error, 'save');

  // Insert the initial payment (required and validated above)
  if (initPayment > 0) {
    // Determine payment type: full if paying total at once, deposit if partial
    const paymentType = initPayment >= totalAmount ? 'full' : 'deposit';

    // create payment record tied to booking
    const { error: paymentError } = await supabase.from('payments').insert({
      booking_id: row.id,
      amount: initPayment,
      payment_type: paymentType,
      recorded_at: new Date().toISOString(),
    });

    if (paymentError) {
      console.error('createBooking: initial payment failed:', paymentError);

      // The booking and its payment are two separate inserts. If the payment failed, undo the booking
      // so it is not left in the database without the payment the user entered.
      // .select('id') confirms a row was actually removed (a delete can succeed while removing nothing).
      const { data: removed, error: rollbackError } = await supabase
        .from('bookings')
        .delete()
        .eq('id', row.id)
        .select('id');

      if (!rollbackError && removed?.length === 1) {
        return {
          success: false,
          error: 'Booking not saved: the initial payment could not be recorded. Please try again.',
        };
      }

      // The undo was not confirmed. The outcome is unknown on both counts: the booking may still exist or may have
      // been removed (the delete's response may have been lost), and the payment itself may have been saved even
      // though its response failed. Do not guess, and do not make further requests here: tell the user how to check.
      console.error('createBooking: rollback of booking not confirmed:', rollbackError || 'no row deleted');
      return {
        success: false,
        rollbackUnconfirmed: true,
        error: `The app could not confirm whether the booking for ${data.guestName.trim()} or its initial payment of ` +
          `${formatCurrency(initPayment)} was saved. Restore your connection, refresh the page and find this booking. ` +
          'If it is listed, check its paid amount and payment history, and only use "Record payment" if the payment ' +
          'is genuinely missing. If it is not listed, create the booking again.',
      };
    }
  }

  const booking = await getBookingById(row.id);
  return { success: true, booking };
};

// ---- Update Operations ----
// This function updates an existing booking
export const updateBooking = async (id, data) => {
  const bookingType = getBookingType(data.typeKey);
  const nights = calculateNights(data.checkIn, data.checkOut);

  const { error } = await supabase
    .from('bookings')
    .update({
      ...toSnake({
        guestName: data.guestName,
        guestPhone: data.guestPhone,
        typeKey: data.typeKey,
        sections: bookingType?.sections,
        isPartial: bookingType?.isPartial,
        bedCount: bookingType?.bedCount,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        nights,
        totalAmount: data.totalAmount,
        notes: data.notes,
      }),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return bookingWriteFailure(error, 'save');
  const booking = await getBookingById(id);
  return { success: true, booking };
};

// ---- Delete Operations ----
export const deleteBooking = async (id) => {
  const { error } = await supabase
    .from('bookings')
    .delete()
    .eq('id', id)

  if (error) return { success: false, error: error.message };
  return { success: true };
};

// ---- Add payment ----
// This function allows adding more payments later (e.g. additional payments, final balance) for an existing booking
export const addPaymentToBooking = async (bookingId, paymentData) => {
  const booking = await getBookingById(bookingId);
  if (!booking) return { success: false, error: 'Booking not found' };

  const amount = parseFloat(paymentData.amount) || 0;
  const outstandingBefore = getOutstandingBalance(booking);

  const paymentType = amount >= outstandingBefore
    ? 'full'
    : 'additional'

  const { error } = await supabase
    .from('payments')
    .insert({
      booking_id: bookingId,
      amount,
      payment_type: paymentType,
      recorded_at: new Date().toISOString(),
    })

  if (error) return { success: false, error: error.message }
  const updated = await getBookingById(bookingId);
  return { success: true, booking: updated }
}

// ---- Conflict detection ----
// This function checks whether a new booking or an edited booking 
// would overlap or conflict with any existing booking in the system in terms of sections and dates
// This function is used before allowing a booking to be created
export const checkConflict = async (typeKey, checkIn, checkOut, excludeId = null) => {
  const bookingType = getBookingType(typeKey);
  if (!bookingType) return false;

  // Check booking conflicts
  const { data: bookings, error: bookingError } = await supabase
    .from('bookings')
    .select('id, sections, check_in, check_out')
  
    if (bookingError) throw bookingError;

  // .some() checks if at least one existing booking causes a conflict
  // How .some(callback) actually works:
  // 1. It loops through the array of elements starting from the beginning
  // 2. It executes the callback function for each array element (in this case each booking)
  // 3. As soon as the callback function returns true for any array element, .some() immediately stops looping further and returns true.
  // 4. If .some() finishes looping through all the array elements and none of them returned true (i.e. all returned false), then .some() returns false.
  const bookingConflict = bookings.some(existing => {
    // During this check, skip the booking being edited - this is very useful when editing an existing booking so that it doesn't conflict with itself.
    if (existing.id === excludeId) return false;

    // Check if any physical section overlaps
    const sectionOverlap = bookingType.sections.some(s => existing.sections.includes(s));
    if (!sectionOverlap) return false;  // If the new and the existing booking share no common sections, then no conflict is possible

    // Check for date overlap
    return datesOverlap(checkIn, checkOut, existing.check_in, existing.check_out);
  });

  if (bookingConflict) return true;

  const lastOccupiedDay = new Date(checkOut);
  lastOccupiedDay.setDate(lastOccupiedDay.getDate() - 1);

  const lastOccupiedStr = lastOccupiedDay.toISOString().split('T')[0];

  // Check closure conflicts
  const { data: closures, error: closureError } = await supabase
    .from('closures')
    .select('section_id, from_date, until_date');

  if (closureError) throw closureError;

  const closureConflict = closures.some(closure => {
    const affectedSection = bookingType.sections.includes(closure.section_id);

    if (!affectedSection) return false;

    return rangesOverlap(
      checkIn,
      lastOccupiedStr,
      closure.from_date,
      closure.until_date,
    );
  });

  return closureConflict;
};

// ---- Section availability ----
// This function checks whether a section is currently (available, occupied or if checkout is today), based on today's date.
export const getSectionStatus = async (sectionId) => {
  const today = new Date().toISOString().split('T')[0];

  // Checks if the section is currently occupied today. If yes, returns the booking and its payments
  const { data } = await supabase
    .from('bookings')
    .select('*, payments(*)')
    .contains('sections', [sectionId])  // checks whether the sections array contains the given section. This skips bookings from other sections
    .lte('check_in', today)
    .gt('check_out', today)
    .maybeSingle()  // returns one matching booking object because only one booking should occupy a section at a time. If no match is found, returns null

  if (!data) return { status: 'available', booking: null };

  // Check if this active booking checkout date is tomorrow
  const booking = toCamel(data);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  if (booking.checkOut === tomorrowStr) return { status: 'checkout-tomorrow', booking, }

  return { status: 'occupied', booking }
};

// This function gets the next upcoming booking for a section
export const getNextBooking = async (sectionId) => {
  const today = new Date().toISOString().split('T')[0];

  const { data } = await supabase
    .from('bookings')
    .select('*')
    .contains('sections', [sectionId])
    .gt('check_in', today)
    .order('check_in', { ascending: true })  // sort by nearest future booking first
    .limit(1)

  return data && data.length > 0 ? toCamel(data[0]) : null;
};

// This function enables you to extend an existing booking (for a guest that is already checked in and wants to stay longer) 
// by updating the check out, nights and total amount.
export const extendBooking = async (bookingId, newCheckOut, extensionFee = 0, paymentReceived = 0) => {
  // Fetch the booking
  const booking = await getBookingById(bookingId);
  if (!booking) return { success: false, error: 'Booking not found' };

  // Validate if new check-out is after the current check-out
  if (newCheckOut <= booking.checkOut) {
    return { success: false, error: 'New check-out must be after the current check-out date' };
  };
  const extraNights = calculateNights(booking.checkOut, newCheckOut);  // Calculate the extra nights extended

  // Validate extension fee and payment amount
  const fee = Number(extensionFee) || 0;
  const received = Number(paymentReceived) || 0;

  if (fee < 0) {
    return {
      success: false,
      error: 'Extension fee cannot be negative.'
    };
  };
  if (received < 0) {
    return {
      success: false,
      error: 'Payment amount cannot be negative',
    }
  }
  if (received > fee) {
    return {
      success: false,
      error: 'Payment amount cannot exceed the extension fee.',
    }
  }

  // Check conflict detection
  const hasConflict = await checkConflict(
    booking.typeKey,
    booking.checkOut,
    newCheckOut,
    booking.id
  );

  if (hasConflict) {
    return {
      success: false,
      error: `Conflict — The selected extension period is unavailable`,
    };
  }

  // Update booking
  const newNights = booking.nights + extraNights;
  const newTotalAmount = booking.totalAmount + fee;

  const { error: updateError } = await supabase
    .from('bookings')
    .update({
      check_out: newCheckOut,
      nights: newNights,
      total_amount: newTotalAmount,
      updated_at: new Date().toISOString(),
    })
    .eq('id', bookingId);
  
  // A rejected extension (e.g. an overlap caught by the database) changes nothing: the payment below is never reached
  if (updateError) {
    return bookingWriteFailure(updateError, 'extend');
  }

  // Record payment if provided
  if (received > 0) {
    const { error: paymentError } = await supabase
      .from('payments')
      .insert({
        booking_id: bookingId,
        amount: received,
        payment_type: 'additional',
        recorded_at: new Date().toISOString(),
      })
    
    if (paymentError) {
      return { 
        success: false, 
        error: paymentError.message || 'Booking was extended but the additional payment could not be recorded.' 
      };
    };
  };

  // Return updated booking
  const updated = await getBookingById(bookingId);
  return { success: true, booking: updated };
};

// This function is for UI. It checks whether the Extend Stay button should be shown
export const canExtendBooking = async (booking) => {
  if (!booking?.checkIn || !booking?.checkOut) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const checkIn = new Date(booking.checkIn + 'T00:00:00');
  const checkOut = new Date(booking.checkOut + 'T00:00:00');

  // Booking must be currently active or on checkout day
  if (!(checkIn <= today && checkOut >= today)) {
    return false;
  }

  // Check whether extending by just one night is possible (i.e. can this booking be extended at all)
  const nextDay = new Date(checkOut);
  nextDay.setDate(nextDay.getDate() + 1);

  const hasConflict = await checkConflict(
    booking.typeKey,
    booking.checkOut,
    dateToLocalString(nextDay),
    booking.id
  );
  return !hasConflict;
};
 
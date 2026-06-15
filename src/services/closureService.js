// This file is your app's closure management service
// It handles manual room/section closures, retrieving closures, checking whether a section is closed and deleting closures.
import { supabase } from "./supabase";

const toCamel = (row) => {
  return {
    id: row.id,
    sectionId: row.section_id,
    fromDate: row.from_date,
    untilDate: row.until_date,
    reason: row.reason,
    createdAt: row.created_at,
  };
};

// Checks for date ranges overlap for closures
export const rangesOverlap = (startA, endA, startB, endB) => {
  return !(endA < startB || startA > endB);
};

// This function fetches all closure records and sorts them by newest first
export const getAllClosures = async () => {
  const { data, error } = await supabase
    .from('closures')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('getAllClosures:', error);
    return [];
  }
  return data.map((row) => toCamel(row));
};

// This function creates a new closure period
export const addClosure = async (sectionId, fromDate, untilDate, reason = '') => {
  // Basic validation
  if (!fromDate || !untilDate) {
    return { success: false, error: 'Please select both a from date and an until date.' };
  }
  if (untilDate < fromDate) {
    return { success: false, error: 'Please select an until date that is on or after the from date.'}
  };

  const today = new Date().toISOString().split('T')[0];

  if (fromDate < today) {
    return { success: false, error: 'Closure start date cannot be in the past' };
  }

  // Check for booking conflicts - prevent closing a section while there are active or upcoming bookings
  const { data: bookings, error: bookingError } = await supabase
    .from('bookings')
    .select('check_in, check_out')
    .contains('sections', [sectionId])

  if (bookingError) {
    return { success: false, error: bookingError.message }
  }

  const hasBookingConflict = bookings.some((booking) => {
    const lastOccupiedDay = new Date(booking.check_out);
    lastOccupiedDay.setDate(lastOccupiedDay.getDate() - 1);

    const lastOccupiedStr = lastOccupiedDay.toISOString().split('T')[0];

    return rangesOverlap(
      fromDate,
      untilDate,
      booking.check_in,
      lastOccupiedStr
    );
  });

  if (hasBookingConflict) {
    return {
      success: false,
      error: 'Cannot close this section. There is already a booking during the selected period'
    };
  }

  // Check for closure conflicts
  const { data: existingClosures, error: closureError } = await supabase
    .from('closures')
    .select('from_date, until_date')
    .eq('section_id', sectionId)

  if (closureError) {
    return {
      success: false,
      error: closureError.message
    };
  }

  const hasClosureConflict = existingClosures.some((closure) => {
    return rangesOverlap(
      fromDate,
      untilDate,
      closure.from_date,
      closure.until_date
    );
  });

  if (hasClosureConflict) {
    return {
      success: false,
      error: 'This section is already closed during the selected period.'
    };
  }

  // Create closure
  const { data, error } = await supabase
    .from('closures')
    .insert({
      section_id: sectionId,
      from_date: fromDate,
      until_date: untilDate,
      reason: reason.trim(),
    })
    .select()  // returns the inserted row
    .single()

  if (error) return { success: false, error: error.message };

  return { success: true, closure: toCamel(data) };
};

// This function deletes a closure
export const removeClosure = async (closureId) => {
  const { error } = await supabase
    .from('closures')
    .delete()
    .eq('id', closureId)
  
  if (error) return { success: false, error: error.message };

  return { success: true };
};

// This function returns a section's active closure for today if any.
// It returns null if there is no active closure today for that section.
export const getSectionClosure = async (sectionId) => {
  const today = new Date().toISOString().split('T')[0];

  const { data } = await supabase
    .from('closures')
    .select('*')
    .eq('section_id', sectionId)
    .lte('from_date', today)
    .gte('until_date', today)
    .maybeSingle()

  if (!data) return null;

  return toCamel(data);
};

// Checks if a section is closed on a specific date 
// (useful for e.g., preventing bookings on closed date)
export const isSectionClosedOnDate = async (sectionId, dateStr) => {
  const { data } = await supabase
    .from('closures')
    .select('id')
    .eq('section_id', sectionId)
    .lte('from_date', dateStr)
    .gte('until_date', dateStr)
    .maybeSingle()

  return !!data;  // returns true or false
};
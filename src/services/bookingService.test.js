// H4 Phase 1: booking saves rejected by the database show a clear message and leave no partial writes
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from './supabase';
import { createBooking, updateBooking, extendBooking } from './bookingService';

// Fake Supabase client: no network or database. Every query is recorded, and `respond` decides each result.
vi.mock('./supabase', () => ({ supabase: { from: vi.fn() } }));

let calls;
let respond;

const makeQuery = (table) => {
  const q = { table, op: 'select', payload: undefined, filters: [] };
  calls.push(q);
  const builder = {
    select(columns) { if (q.op === 'select') q.columns = columns; return builder; },
    insert(payload) { q.op = 'insert'; q.payload = payload; return builder; },
    update(payload) { q.op = 'update'; q.payload = payload; return builder; },
    delete() { q.op = 'delete'; return builder; },
    eq(column, value) { q.filters.push([column, value]); return builder; },
    order() { return builder; },
    single() { q.single = true; return builder; },
    then(resolve, reject) { return Promise.resolve(respond(q)).then(resolve, reject); },
  };
  return builder;
};

const OVERLAP_TWO_BED = { code: '23P01', message: 'conflicting key value violates exclusion constraint "bookings_no_overlap_two_bed"', details: 'Key conflicts with existing key.' };
const OVERLAP_BIG_STUDIO = { code: '23P01', message: 'conflicting key value violates exclusion constraint "bookings_no_overlap_big_studio"', details: 'Key conflicts with existing key.' };
const PERMISSION_DENIED = { code: '42501', message: 'permission denied for table bookings' };

const BOOKING_ROW = {
  id: 'b-1', guest_name: 'Test Guest', guest_phone: '', booking_type_key: 'three-bed-big',
  sections: ['two-bed', 'big-studio'], is_partial: false, bed_count: 3,
  check_in: '2027-01-10', check_out: '2027-01-12', nights: 2, total_amount: 50000, notes: '',
  created_at: '2026-12-26T10:00:00Z', updated_at: null, payments: [],
};

const NEW_BOOKING = {
  guestName: 'Test Guest', guestPhone: '', typeKey: 'two-bed',
  checkIn: '2027-01-10', checkOut: '2027-01-12', totalAmount: 50000, initialPayment: 20000, notes: '',
};

const writesTo = (table) => calls.filter(c => c.table === table && c.op !== 'select');

beforeEach(() => {
  calls = [];
  respond = () => ({ data: null, error: null });
  supabase.from.mockReset();
  supabase.from.mockImplementation(makeQuery);
});

describe('createBooking', () => {
  it('A4: an overlap rejected by the database returns a clear conflict message and records no payment', async () => {
    respond = (q) => (q.table === 'bookings' && q.op === 'insert' ? { data: null, error: OVERLAP_TWO_BED } : { data: null, error: null });

    const result = await createBooking(NEW_BOOKING);

    expect(result).toEqual({
      success: false,
      conflict: true,
      error: 'These dates are no longer available: another booking for the Two-Bed Unit was saved for overlapping dates. Refresh and choose different dates.',
    });
    expect(writesTo('payments')).toHaveLength(0);
    expect(writesTo('bookings').map(c => c.op)).toEqual(['insert']);   // no rollback delete needed
  });

  it.each([
    ['permission denied', PERMISSION_DENIED],
    ['a network failure', { message: 'TypeError: Failed to fetch' }],
  ])('A5: %s keeps its original message, is not a conflict, and records no payment', async (_label, error) => {
    respond = (q) => (q.table === 'bookings' && q.op === 'insert' ? { data: null, error } : { data: null, error: null });

    const result = await createBooking(NEW_BOOKING);

    expect(result).toEqual({ success: false, error: error.message });
    expect(result.conflict).toBeUndefined();
    expect(writesTo('payments')).toHaveLength(0);
  });

  it('A5: an invalid-dates rejection shows the friendly invalid message', async () => {
    respond = (q) => (q.table === 'bookings' && q.op === 'insert'
      ? { data: null, error: { code: '23514', message: 'new row for relation "bookings" violates check constraint "bookings_check_out_after_check_in"' } }
      : { data: null, error: null });

    expect(await createBooking(NEW_BOOKING)).toEqual({ success: false, error: 'Check-out must be after check-in.' });
    expect(writesTo('payments')).toHaveLength(0);
  });
});

describe('updateBooking', () => {
  it('A6: an overlap rejected by the database returns the conflict message', async () => {
    respond = (q) => (q.table === 'bookings' && q.op === 'update' ? { data: null, error: OVERLAP_TWO_BED } : { data: null, error: null });

    const result = await updateBooking('b-1', { ...NEW_BOOKING });

    expect(result.success).toBe(false);
    expect(result.conflict).toBe(true);
    expect(result.error).toContain('another booking for the Two-Bed Unit');
  });

  it('A6: an unrelated error keeps its original message', async () => {
    respond = (q) => (q.table === 'bookings' && q.op === 'update' ? { data: null, error: PERMISSION_DENIED } : { data: null, error: null });

    expect(await updateBooking('b-1', { ...NEW_BOOKING })).toEqual({ success: false, error: PERMISSION_DENIED.message });
  });
});

describe('extendBooking', () => {
  // The booking exists, the app's own pre-check finds no clash, and the booking update result is supplied per test
  const extendResponder = (updateResult) => (q) => {
    if (q.table === 'bookings' && q.op === 'select' && q.single) return { data: BOOKING_ROW, error: null };   // getBookingById
    if (q.table === 'bookings' && q.op === 'select') return { data: [], error: null };                        // checkConflict
    if (q.table === 'closures' && q.op === 'select') return { data: [], error: null };                        // checkConflict
    if (q.table === 'bookings' && q.op === 'update') return updateResult;
    return { data: null, error: null };
  };

  it('A7: an overlap rejected by the database changes nothing and records no payment', async () => {
    respond = extendResponder({ data: null, error: OVERLAP_BIG_STUDIO });

    const result = await extendBooking('b-1', '2027-01-14', 20000, 10000);

    expect(result).toEqual({
      success: false,
      conflict: true,
      error: 'The extension could not be saved: the Big Studio is already booked for part of the new dates. The booking has not been changed.',
    });
    expect(writesTo('payments')).toHaveLength(0);
  });

  it('A8: an unrelated update error keeps its original message and records no payment', async () => {
    respond = extendResponder({ data: null, error: PERMISSION_DENIED });

    expect(await extendBooking('b-1', '2027-01-14', 20000, 10000)).toEqual({ success: false, error: PERMISSION_DENIED.message });
    expect(writesTo('payments')).toHaveLength(0);
  });

  it('A9: a successful extension still records the payment exactly as before', async () => {
    respond = extendResponder({ data: null, error: null });

    const result = await extendBooking('b-1', '2027-01-14', 20000, 10000);

    expect(result.success).toBe(true);
    const update = writesTo('bookings').find(c => c.op === 'update');
    expect(update.payload).toMatchObject({ check_out: '2027-01-14', nights: 4, total_amount: 70000 });
    const payments = writesTo('payments');
    expect(payments).toHaveLength(1);
    expect(payments[0].payload).toMatchObject({ booking_id: 'b-1', amount: 10000, payment_type: 'additional' });
  });

  it('A9: a successful extension with no payment records no payment', async () => {
    respond = extendResponder({ data: null, error: null });

    expect((await extendBooking('b-1', '2027-01-14', 20000, 0)).success).toBe(true);
    expect(writesTo('payments')).toHaveLength(0);
  });
});

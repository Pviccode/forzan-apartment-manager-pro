// H4 Phase 1: recognising database rejections of booking saves
import { describe, it, expect } from 'vitest';
import { classifyBookingWriteError, bookingWriteFailure } from './bookingErrors';

// Error shapes as the Supabase client returns them (PostgreSQL SQLSTATE in `code`)
const overlap = (constraint) => ({
  code: '23P01',
  message: `conflicting key value violates exclusion constraint "${constraint}"`,
  details: 'Key conflicts with existing key.',
});
const check = (constraint) => ({
  code: '23514',
  message: `new row for relation "bookings" violates check constraint "${constraint}"`,
});

describe('classifyBookingWriteError', () => {
  it.each([
    ['bookings_no_overlap_two_bed', 'two-bed', 'Two-Bed Unit'],
    ['bookings_no_overlap_big_studio', 'big-studio', 'Big Studio'],
    ['bookings_no_overlap_small_studio', 'small-studio', 'Small Studio'],
  ])('A1: 23P01 naming %s is an overlap in that section', (constraint, sectionId, sectionLabel) => {
    expect(classifyBookingWriteError(overlap(constraint))).toEqual({ kind: 'overlap', sectionId, sectionLabel });
  });

  it.each([
    ['bookings_check_out_after_check_in', 'Check-out must be after check-in.'],
    ['bookings_sections_valid', 'This booking type is not valid. Refresh the page and try again.'],
  ])('A2: 23514 naming %s is an invalid booking', (constraint, message) => {
    expect(classifyBookingWriteError(check(constraint))).toEqual({ kind: 'invalid', constraint, message });
  });

  it.each([
    ['23P01 from an unrelated constraint', overlap('some_other_constraint')],
    ['23P01 with a look-alike name', overlap('bookings_no_overlap_penthouse')],
    ['23514 from an unrelated constraint', check('payments_payment_type_check')],
    ['an overlap constraint name with the wrong code', { code: '23505', message: 'bookings_no_overlap_two_bed' }],
    ['permission denied (42501)', { code: '42501', message: 'permission denied for table bookings' }],
    ['statement timeout (57014)', { code: '57014', message: 'canceling statement due to statement timeout' }],
    ['a network failure with no code', { message: 'TypeError: Failed to fetch' }],
    ['an empty code', { code: '', message: 'bookings_no_overlap_two_bed' }],
    ['null', null],
    ['undefined', undefined],
  ])('A3: %s is not treated as a booking conflict', (_label, error) => {
    expect(classifyBookingWriteError(error)).toEqual({ kind: 'other' });
  });
});

describe('bookingWriteFailure', () => {
  it('builds the save message for an overlap, flagged as a conflict', () => {
    expect(bookingWriteFailure(overlap('bookings_no_overlap_big_studio'), 'save')).toEqual({
      success: false,
      conflict: true,
      error: 'These dates are no longer available: another booking for the Big Studio was saved for overlapping dates. Refresh and choose different dates.',
    });
  });

  it('builds the extension message for an overlap', () => {
    expect(bookingWriteFailure(overlap('bookings_no_overlap_two_bed'), 'extend')).toEqual({
      success: false,
      conflict: true,
      error: 'The extension could not be saved: the Two-Bed Unit is already booked for part of the new dates. The booking has not been changed.',
    });
  });

  it('keeps the original message for unrelated errors, without a conflict flag', () => {
    expect(bookingWriteFailure({ code: '42501', message: 'permission denied for table bookings' })).toEqual({
      success: false,
      error: 'permission denied for table bookings',
    });
  });

  it('never shows the database detail text', () => {
    const result = bookingWriteFailure(overlap('bookings_no_overlap_two_bed'));
    expect(result.error).not.toContain('Key conflicts');
  });
});

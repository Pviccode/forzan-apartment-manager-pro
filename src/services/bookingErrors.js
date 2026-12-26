// Recognises booking saves that the database rejected because of the booking constraints
// (migration *_bookings_overlap_protection.sql), and turns them into clear messages.
//
// The database is the final authority on overlaps: the app's own conflict check runs first for quick feedback,
// but two saves at nearly the same moment can both pass it. The database then rejects the second one with:
//   23P01 (exclusion_violation): message names bookings_no_overlap_<section>
//   23514 (check_violation):     message names bookings_check_out_after_check_in or bookings_sections_valid
// An error is only treated as one of these when BOTH the code and one of our constraint names match, so unrelated
// failures (permissions, timeouts, lost connections, other constraints) are never shown as booking conflicts.
import { SECTIONS } from '../config/sections';

const OVERLAP_CONSTRAINT = /\bbookings_no_overlap_(two_bed|big_studio|small_studio)\b/;

const INVALID_MESSAGES = {
  bookings_check_out_after_check_in: 'Check-out must be after check-in.',
  bookings_sections_valid: 'This booking type is not valid. Refresh the page and try again.',
};

// Returns { kind: 'overlap', sectionId, sectionLabel } | { kind: 'invalid', constraint, message } | { kind: 'other' }
export const classifyBookingWriteError = (error) => {
  const code = error?.code;
  const text = typeof error?.message === 'string' ? error.message : '';

  if (code === '23P01') {
    const match = OVERLAP_CONSTRAINT.exec(text);
    if (match) {
      const sectionId = match[1].replace(/_/g, '-');
      return { kind: 'overlap', sectionId, sectionLabel: SECTIONS[sectionId]?.label || sectionId };
    }
  }

  if (code === '23514') {
    const constraint = Object.keys(INVALID_MESSAGES).find(name => new RegExp(`\\b${name}\\b`).test(text));
    if (constraint) return { kind: 'invalid', constraint, message: INVALID_MESSAGES[constraint] };
  }

  return { kind: 'other' };
};

// Builds the result a booking save returns after a failed write.
// action: 'save' (create or edit) or 'extend'. Unrelated errors keep their original message, as before.
export const bookingWriteFailure = (error, action = 'save') => {
  const classified = classifyBookingWriteError(error);

  if (classified.kind === 'overlap') {
    const message = action === 'extend'
      ? `The extension could not be saved: the ${classified.sectionLabel} is already booked for part of the new dates. The booking has not been changed.`
      : `These dates are no longer available: another booking for the ${classified.sectionLabel} was saved for overlapping dates. Refresh and choose different dates.`;
    return { success: false, conflict: true, error: message };
  }

  if (classified.kind === 'invalid') {
    return { success: false, error: classified.message };
  }

  return { success: false, error: error?.message };
};

// This file contains pure date helper functions

// This function calculates the number of nights between two dates
export const calculateNights = (checkIn, checkOut) => {
  if (!checkIn || !checkIn) return 0;
  const start = new Date(checkIn + 'T00:00:00');
  const end = new Date(checkOut + 'T00:00:00');
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
};

// This function converts date string to normalized Date object
export const toDateObj = (dateString) => {
  const d = new Date(dateString + 'T00:00:00');
  d.setHours(0, 0, 0, 0);
  return d;
};

// This function formats dates nicely for UI display
export const formatDate = (dateString) => {
  if (!dateString) return '—';
  return new Date(dateString + 'T00:00:00').toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

// For UI display, but shorter
export const formatDateShort = (dateString) => {
  if (!dateString) return '—'
  return new Date(dateString + 'T00:00:00').toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
  })
};

// This function returns today's date as YYYY-MM-DD
export const todayStr = () => {
  return new Date().toISOString().split('T')[0];
};

export const dateToLocalString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

// This function checks if the date ranges of two bookings overlap
// This means 'the two date ranges do NOT overlap if one completely ends before the other starts. That means they DO overlap in all other case
// For example:
// Case 1: No Conflict -> (Existing: 10th - 15th) (New: 16th - 20th). checkIn (16) >= existing checkOut (15) -> no overlap.
// Case 2: No Conflict -> (Existing: 10th - 15th) (New: 5th - 9th). checkOut (9) <= existing checkIn (10) -> no overlap.
// Case 3: Conflict -> (Existing: 10th - 15th) (New: 12th - 18th). checkIn (12) >= existing checkOut (15) -> overlaps
export const datesOverlap = (checkIn, checkOut, existingIn, existingOut) => {
  return !(checkOut <= existingIn || checkIn >= existingOut);
};


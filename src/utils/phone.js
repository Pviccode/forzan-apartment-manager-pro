// This file contains helper functions for phone input

// This function removes everything except digits
// e.g. stripNonDigits("080-1234-5678") returns 08012345678
const stripNonDigits = (value) => {
  return value.replace(/\D/g, '');
};

// This function converts Nigerian numbers to local format
// e.g. 2348012345678 becomes 08012345678
const normalise = (digits) => {
  if (digits.startsWith('234') && digits.length >= 3) {
    return '0' + digits.slice(3);
  }
  return digits;
};

export const formatNigerianPhone = (raw) => {
  const digits = normalise(stripNonDigits(raw));
  const trimmed = digits.slice(0, 11);  // max 11 digits

  if (trimmed.length === 0) return '';
  if (trimmed.length <= 3) return trimmed;
  if (trimmed.length <= 7) return `${trimmed.slice(0, 3)} ${trimmed.slice(3)}`;
  return `${trimmed.slice(0, 3)} ${trimmed.slice(3, 7)} ${trimmed.slice(7)}`;
};

// This function converts for e.g. 080 1234 5678 back into 08012345678
// This is useful for validation
export const getRawDigits = (formatted) => {
  return stripNonDigits(formatted).slice(0, 11);
};
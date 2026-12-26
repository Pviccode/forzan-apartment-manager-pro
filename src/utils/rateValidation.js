// Helpers for the Settings "Nightly Rates" form: the four rate fields, how saved rates fill the form,
// and the validation that must pass before rates are saved.

// The four saved rate keys, in display order, with their form labels
export const RATE_FIELDS = [
  { key: 'one-bed', label: '1 Bed (Partial Unit)' },
  { key: 'two-bed', label: '2 Bed (Full Unit)' },
  { key: 'big-studio', label: 'Big Studio' },
  { key: 'small-studio', label: 'Small Studio' },
];

// Turns saved rates into form values. A missing or zero rate shows as an empty field.
export const ratesToFormValues = (rates) =>
  Object.fromEntries(RATE_FIELDS.map(({ key }) => [key, rates?.[key] || '']));

// Returns the rate as a whole-naira number greater than zero, or null if it is not one.
// Form values are numbers (from AmountInput) or ''; a stored value may be a digit-only string.
const toWholeNairaRate = (value) => {
  let amount;
  if (typeof value === 'number') amount = value;
  else if (typeof value === 'string' && /^\d+$/.test(value.trim())) amount = Number(value.trim());
  else return null;
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
};

const isEmpty = (value) =>
  value === '' || value === null || value === undefined || (typeof value === 'string' && value.trim() === '');

// Validates all four rates. Nothing is converted to zero: every field must hold a whole-naira amount above ₦0.
// Returns { valid, rates, fieldErrors, message }; `rates` holds exactly the four validated numbers, or null if invalid.
export const validateRates = (values) => {
  const fieldErrors = {};
  const rates = {};
  const missing = [];
  const invalid = [];

  for (const { key, label } of RATE_FIELDS) {
    const value = values?.[key];
    if (isEmpty(value)) {
      fieldErrors[key] = 'Enter a nightly rate.';
      missing.push(label);
      continue;
    }
    const amount = toWholeNairaRate(value);
    if (amount === null) {
      fieldErrors[key] = 'Enter a whole-naira amount greater than ₦0.';
      invalid.push(label);
      continue;
    }
    rates[key] = amount;
  }

  if (missing.length === 0 && invalid.length === 0) {
    return { valid: true, rates, fieldErrors: {}, message: '' };
  }

  const parts = [];
  if (missing.length) parts.push(`enter a rate for ${missing.join(', ')}`);
  if (invalid.length) parts.push(`use a whole-naira amount greater than ₦0 for ${invalid.join(', ')}`);
  const message = `Rates not saved. Please ${parts.join(' and ')}.`;

  return { valid: false, rates: null, fieldErrors, message };
};

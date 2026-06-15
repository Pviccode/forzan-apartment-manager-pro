// This file contains helper functions for formatting money values in Nigerian Naira

// This function formats a number into proper Nigerian currency format.
// For e.g., formatCurrency(5000) → ₦5,000
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
};

// This function creates a shortened display of the money (useful for analytics and stats)
// For e.g., formatCurrencyCompact(2500) → ₦3k
export const formatCurrencyCompact = (amount) => {
  const n = amount || 0;
  if (n >= 1_000_000) {
    const value = n / 1_000_000;
    return Number.isInteger(value)
      ? `₦${value}M`
      : `₦${value.toFixed(1)}M`
  }

  if (n >= 1_000) {
    const value = n / 1_000;
    return Number.isInteger(value)
      ? `₦${value}k`
      : `₦${value.toFixed(1)}k`
  }
  return formatCurrency(n);  // for smaller numbers less than 1000
};
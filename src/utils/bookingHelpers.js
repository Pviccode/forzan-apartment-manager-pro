// This file contains pure helper functions for booking & payment calculations
export const getAmountPaid = (booking) => {
  return (booking.payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
};

export const getOutstandingBalance = (booking) => {
  return Math.max(0, (booking.totalAmount || 0) - getAmountPaid(booking))
};

export const getPaymentStatus = (booking) => {
  const paid = getAmountPaid(booking);
  if (paid >= (booking.totalAmount || 0)) return 'paid';
  return 'part-paid'
};
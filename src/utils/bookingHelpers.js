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

// This function determines if a booking is currently active
// It returns either true or false
export const isBookingActive = (booking) => {
  if (!booking?.checkIn || !booking?.checkOut) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const checkIn = new Date(booking.checkIn + 'T00:00:00');
  const checkOut = new Date(booking.checkOut + 'T00:00:00');

  return checkIn <= today && checkOut > today;
};

// This file contains a custom hook that prepares all the data needed by the Payments page
import { useState, useMemo } from "react";
import { useApp } from './useApp';
import { getAmountPaid, getOutstandingBalance } from "../utils/bookingHelpers";

export const usePayments = () => {
  const { bookings, recordPayment } = useApp();
  const [paymentBooking, setPaymentBooking] = useState(null);

  // The callback function returns calculated values useful for the KPI cards in the Payments page
  const kpis = useMemo(() => {
    const totalCollected = bookings.reduce((sum, b) => sum + getAmountPaid(b), 0);  // total money collected across all bookings in the system
    const totalExpected = bookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
    const totalOutstanding = bookings.reduce((sum, b) => sum + getOutstandingBalance(b), 0);
    const collectionRate = totalExpected > 0
      ? Math.round((totalCollected / totalExpected) * 100) : 0;

    return {
      totalCollected, totalExpected,
      totalOutstanding, collectionRate
    };

  }, [bookings]);

  // A list of bookings with outstanding balance and sort by largest debt first
  const outstandingBookings = useMemo(() =>
    bookings
      .filter(b => getOutstandingBalance(b) > 0)
      .sort((a, b) => getOutstandingBalance(b) - getOutstandingBalance(a)),
    [bookings]
  );

  // A list of all payments
  const allPayments = useMemo(() => {
    const payments = [];
    bookings.forEach(booking => {
      (booking.payments || []).forEach(p => {
        payments.push({
          ...p,
          guestName: booking.guestName,
          typeKey: booking.typeKey,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
        })
      });
    });

    // sort by newest payment first
    return payments.sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt));
  }, [bookings]);

  return {
    paymentBooking, setPaymentBooking, recordPayment,
    kpis, outstandingBookings, allPayments,
  };
};
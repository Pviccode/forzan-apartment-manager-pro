// Instead of putting all the state, filtering logic, and booking modal logic directly inside the
// Bookings page component. This custom hook handles all of that.
import { useState, useMemo } from "react";
import { useApp } from "./useApp";
import { getPaymentStatus } from "../utils/bookingHelpers";

export const useBookingsPage = () => {
  const { bookings, addBooking, editBooking, removeBooking, recordPayment } = useApp();

  // ---- Filter state ----
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterMonth, setFilterMonth] = useState("all");

  // ---- Modal state ----
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [editingBooking, setEditBooking] = useState(null);  // tracks the booking currently being edited
  const [detailBooking, setDetailBooking] = useState(null);  // tracks the booking currently being viewed
  const [paymentBooking, setPaymentBooking] = useState(null);  // tracks the booking currently receiving a payment
  const [deletingBooking, setDeletingBooking] = useState(null);  // tracks the booking awaiting delete confirmation

  // ---- Filtered bookings ----
  const filteredBookings = useMemo(() => {
    return bookings.filter(b => {
      const matchSearch = !search ||
        b.guestName.toLowerCase().includes(search.toLowerCase()) ||
        (b.guestPhone || '').includes(search);
      const matchType = filterType === 'all' || b.typeKey === filterType;
      const matchStatus = filterStatus === 'all' || getPaymentStatus(b) === filterStatus;
      const matchMonth = filterMonth === 'all' || b.checkIn?.startsWith(filterMonth);
      return matchSearch && matchType && matchStatus && matchMonth;
    });
  }, [bookings, search, filterType, filterStatus, filterMonth]);

  // builds the month dropdown (it builds a unique list of months with bookings)
  const availableMonths = useMemo(() => {
    const months = new Set();

    bookings.forEach(booking => {
      const start = new Date(booking.checkIn + 'T00:00:00');
      // Checkout day is not occupied. Move back one day to get the last occupied night.
      const end = new Date(booking.checkOut + 'T00:00:00');
      end.setDate(end.getDate() - 1)

      // This moves to the first day of the booking's month since we are only interested in months, and not days.
      const current = new Date(
        start.getFullYear(),
        start.getMonth(),
        1
      );

      // Keep running as long as current has not gone past checkout date
      while (current <= end) {
        const month = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;

        months.add(month);

        // Move to the first day of the next month
        current.setMonth(current.getMonth() + 1);
      }
    });

    return [...months].sort().reverse();  // sort the months in reverse order (newest month appears first)
  }, [bookings]);

  // ---- Actions ----
  const openNewBooking = () => {
    setEditBooking(null);
    setBookingModalOpen(true);
  };

  const openEditBooking = (booking) => {
    setEditBooking(booking);
    setBookingModalOpen(true);
    setDetailBooking(null);  // close detail modal
  };

  const closeBookingModal = () => {
    setBookingModalOpen(false);
    setEditBooking(null);
  };

  const openDetail = (booking) => {
    setDetailBooking(booking);
  };

  const closeDetail = () => {
    setDetailBooking(null);
  };

  const openPayment = (booking) => { 
    setPaymentBooking(booking); 
    setDetailBooking(null);
  };

  const closePayment = () => { 
    setPaymentBooking(null); 
  };

  const openDelete = (booking) => {
    setDeletingBooking(booking);
  };

  const closeDelete = () => {
    setDeletingBooking(null);
  };

  // Called only after the user confirms in the delete dialog.
  // Returns the result so the dialog can show success or keep itself open with an error.
  const handleDeleteBooking = async (bookingId) => {
    return await removeBooking(bookingId);
  };

  return {
    filteredBookings, availableMonths, bookings,
    search, setSearch, filterType, setFilterType,
    filterStatus, setFilterStatus, filterMonth, setFilterMonth,
    bookingModalOpen, editingBooking, detailBooking, paymentBooking, deletingBooking,
    openNewBooking, openEditBooking, closeBookingModal,
    openDetail, closeDetail, openPayment, closePayment, openDelete, closeDelete,
    addBooking, editBooking, recordPayment, handleDeleteBooking,
  };
};
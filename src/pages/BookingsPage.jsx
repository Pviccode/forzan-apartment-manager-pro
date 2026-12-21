import { useState } from "react";
import { useApp } from "../hooks/useApp";
import { useToast } from "../hooks/useToast";
import { useBookingsPage } from "../hooks/useBookingsPage";
import { BOOKING_TYPE_LIST } from "../config/bookingTypes";
import { Plus, Search } from "lucide-react";
import Button from "../components/ui/Button";
import BookingModal from "../components/bookings/BookingModal";
import BookingsTable from "../components/bookings/BookingsTable";
import BookingDetail from "../components/bookings/BookingDetail";
import PaymentModal from "../components/payments/PaymentModal";
import ExtendBookingModal from "../components/bookings/ExtendBookingModal";
import DeleteBookingModal from "../components/bookings/DeleteBookingModal";
import { extendBooking } from "../services/bookingService";

const BookingsPage = () => {
  const { loading } = useApp();
  const { toast } = useToast();
  const page = useBookingsPage();
  const [isExtendBookingOpen, setIsExtendingBookingOpen] = useState(null);

  const handleSave = async (mode, id, data) => {
    const result = mode === 'add' 
      ? await page.addBooking(data)
      : await page.editBooking(id, data);

    if (result?.success) {
      toast.success(mode === 'add' ? 'Booking saved successfully.' : 'Booking updated.');
    } else {
      // An unconfirmed rollback needs the user to check the booking, so that warning stays until dismissed (duration 0)
      toast.error(result?.error || 'Something went wrong.', result?.rollbackUnconfirmed ? 0 : undefined);
    }
    return result;
  };

  const handleExtend = async (bookingId, newCheckOut, extensionFee, paymentReceived) => {
    const result = await extendBooking(bookingId, newCheckOut, extensionFee, paymentReceived);
    if (result?.success) {
      toast.success('Stay extended successfully.');
      setIsExtendingBookingOpen(null);
    } else {
      toast.error(result?.error || 'Failed to extend stay.');
    }
    return result;
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-100">
        <div className="text-ink-muted text-sm">Loading bookings...</div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl">

      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-heading text-3xl font-semibold text-ink tracking-tight">
            Bookings
          </h2>
          <p className="text-sm text-ink-muted mt-1">
            {page.filteredBookings.length} booking{page.filteredBookings.length !== 1 ? 's' : ''}
            {page.filterType !== 'all' || page.filterStatus !== 'all' ||
             page.filterMonth !== 'all' || page.search ? ' — filtered' : ' total'}
          </p>
        </div>
        <Button onClick={page.openNewBooking}>
          <Plus size={16} />
          New booking
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">

        {/* Search */}
        <div className="relative flex-1 min-w-50">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" />
          <input 
            type="text"
            value={page.search}
            onChange={e => page.setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-sm bg-bg-card border border-line rounded 
            focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-light transition-all"
          />
        </div>

        {/* Booking type filter */}
        <select
          value={page.filterType}
          onChange={e => page.setFilterType(e.target.value)}
          className="px-3 py-2 text-sm bg-bg-card border border-line rounded focus:outline-none focus:border-primary cursor-pointer"
        >
          <option>All booking types</option>
          {BOOKING_TYPE_LIST.map(t => (
            <option key={t.key} value={t.key}>{t.label}</option>
          ))}
        </select>

        {/* Status filter */}
        <select
          value={page.filterStatus}
          onChange={e => page.setFilterStatus(e.target.value)}
          className="px-3 py-2 text-sm bg-bg-card border border-line rounded focus:outline-none 
          focus:border-primary cursor-pointer"
        >
          <option value="all">All payment statuses</option>
          <option value="paid">Paid</option>
          <option value="part-paid">Part paid</option>
        </select>

        {/* Month filter */}
        {page.availableMonths.length > 0 && (
          <select
            value={page.filterMonth}
            onChange={e => page.setFilterMonth(e.target.value)}
            className="px-3 py-2 text-sm bg-bg-card border border-line rounded focus:outline-none 
            focus:border-primary cursor-pointer"
          >
            <option value="all">All booking months</option>
            {page.availableMonths.map(m => {
              const [yr, mo] = m.split('-');
              const label = new Date(yr, mo - 1).toLocaleDateString('en-NG', {
                month: 'long', year: 'numeric',
              });
              return <option key={m} value={m}>{label}</option>
            })}
          </select>
        )}
      </div>

      {/* Bookings table */}
      <div className="bg-bg-card border border-line rounded-lg shadow-sm overflow-hidden">
        <BookingsTable 
          bookings={page.filteredBookings}
          onRowClick={page.openDetail}
          onEdit={page.openEditBooking}
          onPay={page.openPayment}
          onDelete={page.openDelete}
        />
      </div>

      {/* Modals */}
      {page.bookingModalOpen && (
        <BookingModal
          booking={page.editingBooking}
          onSave={handleSave}
          onClose={page.closeBookingModal}
        />
      )}

      {page.detailBooking && (
        <BookingDetail 
          booking={page.detailBooking}
          onEdit={page.openEditBooking}
          onPay={page.openPayment}
          onExtend={booking => {
            page.closeDetail();
            setIsExtendingBookingOpen(booking);
          }}
          onClose={page.closeDetail}
        />
      )}

      {page.paymentBooking && (
        <PaymentModal 
          booking={page.paymentBooking}
          onSave={page.recordPayment}
          onClose={page.closePayment}
        />
      )}

      {page.deletingBooking && (
        <DeleteBookingModal
          booking={page.deletingBooking}
          onConfirm={page.handleDeleteBooking}
          onClose={page.closeDelete}
        />
      )}

      {isExtendBookingOpen && (
        <ExtendBookingModal 
          booking={isExtendBookingOpen}
          onSave={handleExtend}
          onClose={() => setIsExtendingBookingOpen(null)}
        />
      )}
    </div>
  )
}

export default BookingsPage;
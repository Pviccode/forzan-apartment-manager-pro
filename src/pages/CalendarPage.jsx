import { useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import Button from "../components/ui/Button";
import { useApp } from "../hooks/useApp";
import { useCalendar } from "../hooks/useCalendar";
import CalendarGrid from "../components/calendar/CalendarGrid";
import CalendarDayDetail from "../components/calendar/CalendarDayDetail";
import BookingDetail from "../components/bookings/BookingDetail";
import PaymentModal from "../components/payments/PaymentModal";

const CalendarPage = () => {
  const { loading, recordPayment } = useApp();
  const { grid, monthLabel, prevMonth, nextMonth, goToToday } = useCalendar();

  const [selectedCell, setSelectedCell] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [paymentBooking, setPaymentBooking] = useState(null);
  
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-100">
        <div className="text-ink-muted text-sm">Loading calendar...</div>
      </div>
    )
  };

  return (
    <div className="p-6 max-w-7xl">

      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h2 className="font-heading text-3xl font-semibold text-ink tracking-tight">Calendar</h2>
          <p className="text-sm text-ink-muted mt-1">Monthly view — click any marked day to see bookings</p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={prevMonth}>
            <ChevronLeft size={16} />
          </Button>
          <span className="font-heading text-lg font-semibold text-ink min-w-45 text-center">
            {monthLabel}
          </span>
          <Button variant="ghost" size="sm" onClick={nextMonth}>
            <ChevronRight size={16} />
          </Button>
          <Button variant="ghost" size="sm" onClick={goToToday} className="ml-2">
            <CalendarDays size={15} />
            Today
          </Button>
        </div>
      </div>

      <CalendarGrid grid={grid} onDayClick={setSelectedCell} />

      {selectedCell && (
        <CalendarDayDetail 
          cell={selectedCell}
          onClose={() => setSelectedCell(null)}
          onViewBooking={booking => {
            setSelectedCell(null);
            setSelectedBooking(booking);
          }}
        />
      )}

      {selectedBooking && (
        <BookingDetail 
          booking={selectedBooking}
          onEdit={() => {}}
          onPay={booking => {
            setSelectedBooking(null);
            setPaymentBooking(booking);
          }}
          onClose={() => setSelectedBooking(null)}
        />
      )}

      {paymentBooking && (
        <PaymentModal 
          booking={paymentBooking}
          onSave={recordPayment}
          onClose={() => setPaymentBooking(null)}
        />
      )}

    </div>
  )
}

export default CalendarPage;
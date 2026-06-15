import Modal from "../ui/Modal";
import TypeBadge from "../ui/TypeBadge";
import PaymentBadge from "../ui/PaymentBadge";
import { SECTIONS } from '../../config/sections';
import { formatDate } from "../../utils/dates";
import { formatCurrency } from '../../utils/currency';
import { getPaymentStatus, getOutstandingBalance } from "../../utils/bookingHelpers";

const CalendarDayDetail = ({ cell, onClose, onViewBooking }) => {
  const dateLabel = cell.date.toLocaleDateString('en-NG', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <Modal title={dateLabel} onClose={onClose}>
      <div className="flex flex-col gap-4">

        {cell.bookings.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide mb-2">Bookings</p>
            <div className="flex flex-col gap-2">
              {cell.bookings.map(booking => {
                const sections = booking.sections;
                const status = getPaymentStatus(booking);
                const balance = getOutstandingBalance(booking);

                return (
                  <div
                    key={booking.id}
                    onClick={() => onViewBooking(booking)}
                    className="flex items-start gap-3 p-3 border border-line rounded-md hover:bg-bg-hover
                    hover:border-primary-border cursor-pointer transition-all duration-150"
                  >
                    <div className="flex flex-col gap-1 pt-0.5">
                      {sections.map(sId => (
                        <span key={sId} className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: SECTIONS[sId]?.color }}></span>
                      ))}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-ink">{booking.guestName}</span>
                        <TypeBadge typeKey={booking.typeKey} size="sm" />
                        <PaymentBadge status={status} />
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {formatDate(booking.checkIn)} → {formatDate(booking.checkOut)} · {booking.nights} night{booking.nights !== 1 ? 's' : ''} 
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {formatCurrency(booking.totalAmount)}
                        {balance > 0 && <span className="text-danger ml-2">· {formatCurrency(balance)} outstanding</span>}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {cell.closures.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide mb-2">Closed sections</p>
            <div className="flex flex-col gap-2">
              {cell.closures.map(closure => (
                <div 
                  key={closure.id} 
                  className="flex items-center gap-3 p-3 border border-closed-border bg-closed-light rounded-md"
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-closed" />
                  <div>
                    <p className="text-sm font-medium text-closed">
                      {SECTIONS[closure.sectionId]?.label || closure.sectionId}
                    </p>
                    {closure.reason && <p className="text-xs text-ink-muted mt-0.5">{closure.reason}</p>}
                    <p className="text-xs text-ink-muted mt-0.5">Until {formatDate(closure.untilDate)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

export default CalendarDayDetail;
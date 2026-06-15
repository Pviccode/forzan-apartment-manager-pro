import { AlertCircle } from "lucide-react";
import Button from "../ui/Button";
import TypeBadge from "../ui/TypeBadge";
import { formatCurrency } from "../../utils/currency";
import { formatDate } from "../../utils/dates";
import { getAmountPaid, getOutstandingBalance } from "../../utils/bookingHelpers";

const OutstandingList = ({ bookings, onPay }) => {
  if (bookings.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-ink-faint">
        <AlertCircle size={32} className="text-success opacity-40" />
        <p className="text-sm">All bookings are fully paid.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col divide-y divide-line">
      {bookings.map(booking => {
        const paid = getAmountPaid(booking);
        const balance = getOutstandingBalance(booking);
        const pct = Math.round((paid / booking.totalAmount) * 100);  // calculates how much of the booking has been paid for in percent

        return (
          <div key={booking.id} className="py-4 flex items-center gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-sm font-medium text-ink">{booking.guestName}</span>
                <TypeBadge typeKey={booking.typeKey} size="sm" />
              </div>
              <p className="text-xs text-ink-muted">
                {formatDate(booking.checkIn)} → {formatDate(booking.checkOut)}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-bg-secondary rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-xs text-ink-muted w-8 text-right">{pct}%</span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-ink-muted mb-0.5">
                Paid {formatCurrency(paid)} of {formatCurrency(booking.totalAmount)}
              </p>
              <p className="text-sm font-bold text-danger">
                {formatCurrency(balance)} outstanding
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onPay(booking)} className="shrink-0">
              Record payment
            </Button>
          </div>
        );
      })}
    </div>
  )
}

export default OutstandingList;
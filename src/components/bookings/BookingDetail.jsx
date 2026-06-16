import { useEffect, useState } from "react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import TypeBadge from "../ui/TypeBadge";
import PaymentBadge from "../ui/PaymentBadge";
import { formatDate } from "../../utils/dates";
import { formatCurrency } from "../../utils/currency";
import { 
  getAmountPaid, getOutstandingBalance, getPaymentStatus, 
  isBookingActive,
} from "../../utils/bookingHelpers";
import { canExtendBooking } from "../../services/bookingService";

const BookingDetail = ({ booking, onEdit, onPay, onExtend, onClose }) => {
  const [showExtendButton, setShowExtendButton] = useState(false);
  const paid = getAmountPaid(booking);
  const balance = getOutstandingBalance(booking);
  const status = getPaymentStatus(booking);
  const isPaid = status === 'paid';
  const active = isBookingActive(booking);

  // This checks asynchronously whether the Extend Stay button should be shown or not
  // Note: The cancelled variable is used to prevent updating the state after the component is no longer active or has been unmounted
  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      if (!booking) return;

      try {
        const canExtend = await canExtendBooking(booking);

        if (!cancelled) {
          setShowExtendButton(canExtend);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setShowExtendButton(false);
        }
      }
    };
    check();

    // Runs when the component unmounts (the modal closes)
    // or dependency changes (Booking A -> B). Before the effect runs again, React executes: cancelled = true for the old effect
    return () => {
      cancelled = true;
    };
  }, [booking]);

  return (
    <Modal title="Booking Details" onClose={onClose}>
      <div className="flex flex-col gap-5">

        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h4 className="font-heading text-xl font-semibold text-ink">
              {booking.guestName}
            </h4>
            {booking.guestPhone && (
              <p className="text-sm text-ink-muted mt-0.5">{booking.guestPhone}</p>
            )}
          </div>
          <div className="flex itesm-center gap-2 shrink-0">
            <TypeBadge typeKey={booking.typeKey} />
            <PaymentBadge status={status} />
          </div>
        </div>

        {/* Active badge */}
        {active && (
          <div className="flex items-center gap-2 bg-success-light border border-success-border rounded-md px-3 py-2">
            <span className="w-2 h-2 rounded-full bg-success shrink-0 animate-pulse" />
            <span className="text-xs font-medium text-success">Currently checked in</span>
          </div>
        )}

        {/* Booking info */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-bg-secondary rounded-md p-3">
            <p className="text-xs text-ink-muted mb-1">Check-in</p>
            <p className="text-sm font-medium text-ink">{formatDate(booking.checkIn)}</p>
          </div>
          <div className="bg-bg-secondary rounded-md p-3">
            <p className="text-xs text-ink-muted mb-1">Check-out</p>
            <p className="text-sm font-medium text-ink">{formatDate(booking.checkOut)}</p>
          </div>
          <div className="bg-bg-secondary rounded-md p-3">
            <p className="text-xs text-ink-muted mb-1">Duration</p>
            <p className="text-sm font-medium text-ink">
              {booking.nights} night{booking.nights !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {/* Payment summary */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-bg-secondary rounded-md p-3">
            <p className="text-xs text-ink-muted mb-1">Total amount</p>
            <p className="text-sm font-semibold text-ink">{formatCurrency(booking.totalAmount)}</p>
          </div>
          <div className="bg-success-light rounded-md p-3">
            <p className="text-xs text-ink-muted mb-1">Amount paid</p>
            <p className="text-sm font-semibold text-success">{formatCurrency(paid)}</p>
          </div>
          <div className={`rounded-md p-3 ${balance > 0 ? 'bg-danger-light' : 'bg-success-light'}`}>
            <p className="text-xs text-ink-muted mb-1">Balance</p>
            <p className={`text-sm font-semibold ${balance > 0 ? 'text-danger' : 'text-success'}`}>
              {balance > 0 ? formatCurrency(balance) : 'None'}
            </p>
          </div>
        </div>

        {/* Payment history */}
        {booking.payments?.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide mb-2">
              Payment history
            </p>
            <div 
              className="flex flex-col divide-y divide-line border border-line
              rounded-md overflow-hidden"
            >
              {booking.payments.map(p => (
                <div 
                  key={p.id} 
                  className="flex items-center justify-between px-3 py-2.5"
                >
                  <p className="text-xs font-medium text-ink">{p.paymentType} payment</p>
                  <p className="text-sm font-semibold text-success">
                    + {formatCurrency(p.amount)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {booking.notes && (
          <div>
            <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide mb-1">Notes</p>
            <p className="text-sm text-ink bg-bg-secondary rounded-md px-3 py-2.5 leading-relaxed">{booking.notes}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-line">
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <div className="flex gap-2 flex-wrap justify-end">
            {!isPaid && (
              <Button variant="ghost" onClick={() => onPay(booking)}>
                Record payment
              </Button>
            )}
            {/* Extend stay */}
            {showExtendButton && (
              <Button variant="ghost" onClick={() => onExtend(booking)}>
                Extend stay
              </Button>
            )}
            <Button onClick={() => onEdit(booking)}>
              Edit booking
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default BookingDetail;
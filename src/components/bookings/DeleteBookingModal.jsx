import { useState, useRef } from "react";
import { Trash2 } from "lucide-react";
import { useToast } from "../../hooks/useToast";
import Modal from "../ui/Modal";
import TypeBadge from "../ui/TypeBadge";
import Button from "../ui/Button";
import { getBookingType } from "../../config/bookingTypes";
import { formatDate } from "../../utils/dates";
import { formatCurrency } from "../../utils/currency";
import { getAmountPaid } from "../../utils/bookingHelpers";

// Confirmation step before a booking is permanently deleted.
// Deleting a booking also removes its payment records (database cascade).
const DeleteBookingModal = ({ booking, onConfirm, onClose }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);  // blocks duplicate submissions before the re-render disables the button

  const amountPaid = getAmountPaid(booking);
  const paymentCount = booking.payments?.length || 0;
  const typeLabel = getBookingType(booking.typeKey)?.label || booking.typeKey;

  // Do not allow the dialog to be dismissed while the delete request is in progress
  const handleClose = () => {
    if (inFlight.current) return;
    onClose();
  };

  const handleConfirm = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError('');

    let result;
    try {
      result = await onConfirm(booking.id);
    } catch (err) {
      // Unexpected failure (e.g. network error thrown instead of returned): keep the dialog open so the user can retry
      console.error('Delete booking failed:', err);
      result = { success: false, error: 'Failed to delete booking due to an unexpected error. Please try again.' };
    } finally {
      inFlight.current = false;
      setLoading(false);
    }

    if (result?.success) {
      toast.success('Booking deleted.');
      onClose();
    } else {
      const message = result?.error || 'Failed to delete booking. Please try again.';
      toast.error(message);
      setError(message);
    }
  };

  return (
    <Modal title="Delete Booking" onClose={handleClose}>
      <div className="flex flex-col gap-4">

        {/* Booking summary */}
        <div className="bg-bg-secondary rounded-md px-4 py-3 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-ink">{booking.guestName}</span>
            <TypeBadge typeKey={booking.typeKey} size="sm" />
          </div>
          <p className="text-xs text-ink-muted">{typeLabel}</p>
          <p className="text-xs text-ink-muted">
            {formatDate(booking.checkIn)} → {formatDate(booking.checkOut)} · {booking.nights} night{booking.nights !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Amounts */}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="bg-bg-secondary rounded p-2">
            <p className="text-xs text-ink-muted mb-0.5">Total</p>
            <p className="text-sm font-semibold text-ink">{formatCurrency(booking.totalAmount)}</p>
          </div>
          <div className="bg-success-light rounded p-2">
            <p className="text-xs text-ink-muted mb-0.5">Paid</p>
            <p className="text-sm font-semibold text-success">{formatCurrency(amountPaid)}</p>
          </div>
        </div>

        {/* Warning */}
        <p className="text-sm text-danger bg-danger-light rounded-md px-4 py-3 leading-relaxed">
          This permanently deletes this booking and its {paymentCount} payment record{paymentCount !== 1 ? 's' : ''}.
          This cannot be undone.
        </p>

        {error && <p className="text-sm text-danger">{error}</p>}

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <Button variant="ghost" onClick={handleClose} disabled={loading}>Cancel</Button>
          <Button variant="danger" onClick={handleConfirm} disabled={loading}>
            <Trash2 size={14} />
            {loading ? 'Deleting...' : 'Delete booking'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default DeleteBookingModal;

import { useState } from "react";
import { useToast } from "../../hooks/useToast";
import Modal from "../ui/Modal";
import TypeBadge from "../ui/TypeBadge";
import AmountInput from "../ui/AmountInput";
import Button from "../ui/Button";
import { formatDate } from "../../utils/dates";
import { formatCurrency } from "../../utils/currency";
import { getAmountPaid, getOutstandingBalance } from "../../utils/bookingHelpers";

const PaymentModal = ({ booking, onSave, onClose }) => {
  const { toast } = useToast();
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const balance = getOutstandingBalance(booking);
  const amountPaid = getAmountPaid(booking);

  const handleSave = async () => {
    const amt = Number(amount);
    if (!amt || amt <=0) {
      setError('Please enter a valid amount');
      return;
    }
    if (amt > balance) {
      setError(`Amount exceeds outstanding balance of ${formatCurrency(balance)}`);
      return;
    }

    setLoading(true);
    setError('');

    const result = await onSave(booking.id, {
      amount: amt,
    });

    setLoading(false);
    if (result?.success) {
      toast.success('Payment recorded');
      onClose();
    } else {
      toast.error(result?.error || 'Failed to record payment.');
      setError(result?.error || 'Failed to record payment');
    }
  };

  return (
    <Modal title="Record Payment" onClose={onClose}>
      <div className="flex flex-col gap-4">

        {/* Booking summary */}
        <div className="bg-bg-secondary rounded-md px-4 py-3 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-ink">{booking.guestName}</span>
            <TypeBadge typeKey={booking.typeKey} size="sm" />
          </div>
          <p className="text-xs text-ink-muted">
            {formatDate(booking.checkIn)} → {formatDate(booking.checkOut)} · {booking.nights} night{booking.nights !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Payment breakdown */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-bg-secondary rounded p-2">
            <p className="text-xs text-ink-muted mb-0.5">Total</p>
            <p className="text-sm font-semibold text-ink">{formatCurrency(booking.totalAmount)}</p>
          </div>
          <div className="bg-success-light rounded p-2">
            <p className="text-xs text-ink-muted mb-0.5">Paid</p>
            <p className="text-sm font-semibold text-success">{formatCurrency(amountPaid)}</p>
          </div>
          <div className="bg-danger-light rounded p-2">
            <p className="text-xs text-ink-muted mb-0.5">Outstanding</p>
            <p className="text-sm font-semibold text-danger">{formatCurrency(balance)}</p>
          </div>
        </div>

        {/* Previous payments */}
        {booking.payments?.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
              Payment history
            </p>
            <div className="flex flex-col divide-y divide-line border border-line rounded-md overflow-hidden">
              {booking.payments.map(p => (
                <div key={p.id} className="flex items-center justify-between px-3 py-2">
                  <span className="text-xs font-medium text-ink">{p.paymentType || '—'}</span>
                  <span className="text-sm font-semibold text-success">
                    {formatCurrency(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Amount */}
        <AmountInput 
          label="Amount to record (₦) *"
          value={amount}
          onChange={setAmount}
          placeholder="1,000"
        />

        {error && <p className="text-sm text-danger">{error}</p>}

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? 'Recording...' : 'Record payment'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default PaymentModal;
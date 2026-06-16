import { useState, useMemo } from "react";
import { useApp } from "../../hooks/useApp";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import TypeBadge from "../ui/TypeBadge";
import DatePicker from "../ui/DatePicker";
import AmountInput from "../ui/AmountInput";
import { calculateNights, formatDate, dateToLocalString } from "../../utils/dates";
import { formatCurrency } from "../../utils/currency";
import { getOutstandingBalance } from "../../utils/bookingHelpers";
import { getSuggestedAmount } from "../../services/settingsService";

const EMPTY_ERRORS = {
  date: '',
  amount: '',
  fee: '',
  received: '',
  general: '',
};

const ExtendBookingModal = ({ booking, onSave, onClose }) => {
  const { bookings, closures, settings } = useApp();

  const [newCheckOut, setNewCheckOut] = useState('');
  const [extraPayment, setExtraPayment] = useState('');
  const [extensionFee, setExtensionFee] = useState('');
  const [paymentReceived, setPaymentReceived] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState(() => ({ ...EMPTY_ERRORS }));

  // Calculated extra nights
  const extraNights = newCheckOut
    ? calculateNights(booking.checkOut, newCheckOut)
    : 0;

  // This is an IIFE (Immediately Invoked Function Expression)
  // the final parentheses at the end executes the function immediately
  const minExtensionDate = (() => {
    const d = new Date(booking.checkOut);
    d.setDate(d.getDate() + 1);

    return dateToLocalString(d);
  })();

  // Runs when user selects a new checkout date
  const handleCheckOutChange = (dateStr) => {
    setNewCheckOut(dateStr);
    setErrors(prev => ({ ...prev, date: '' }));
    if (dateStr) {
      const nights = calculateNights(booking.checkOut, dateStr);
      const suggested = getSuggestedAmount(booking.typeKey, nights, settings.rates || {});
      if (suggested > 0) setExtensionFee(suggested);
    } else {
      setExtensionFee('');
      setPaymentReceived('');
    }
  };

  // Blocked ranges for the date picker
  const bookedRanges = useMemo(() =>
    bookings
      .filter(b => {
        if (b.id === booking?.id) return false;  // exclude current booking if in edit mode
        return (booking.sections || []).some(s => (b.sections || []).includes(s));
      })
      .map(b => ({ from: b.checkIn, to: b.checkOut })),
    [bookings, booking]
  );

  // Only closures afftecting selected sections are included
  const closedRanges = useMemo(() => 
    closures
      .filter(c => (booking.sections || []).includes(c.sectionId))
      .map(c => ({ from: c.fromDate, to: c.untilDate })),
    [closures, booking]
  );

  const handleConfirm = async () => {
    const fee = Number(extensionFee) || 0;
    const received = Number(paymentReceived) || 0;
    const errs = {};
    if (!newCheckOut) {
      errs.date = 'Please select a new check-out date.';
    } else if (extraNights <= 0) {
      errs.date = 'New check-out must be after the current check-out date.';
    }

    if (fee < 0) {
      errs.fee = 'Extension fee cannot be negative';
    }
    if (received < 0) {
      errs.received = 'Payment amount cannot be negative';
    }
    if (received > fee) {
      errs.received = 'Payment amount cannot exceed the extension fee.';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setErrors({ ...EMPTY_ERRORS });
    setLoading(true);

    try {
      const result = await onSave(
        booking.id, newCheckOut, 
        Number(extensionFee) || 0, 
        Number(paymentReceived) || 0
      );
      if (!result.success) {
        setErrors({
          ...EMPTY_ERRORS,
          general: result.error || 'Failed to extend booking.'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const currBalance = getOutstandingBalance(booking);

  return (
    <Modal title="Extend Stay" onClose={onClose}>
      <div className="flex flex-col gap-5">

        {/* Booking summary */}
        <div className="bg-bg-secondary rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-semibold text-ink">{booking.guestName}</span>
            <TypeBadge typeKey={booking.typeKey} size="sm" />
          </div>
          <p className="text-xs text-ink-muted">
            Currently checked in · checking out{' '}
            <span className="font-medium text-ink">{formatDate(booking.checkOut)}</span>
          </p>
        </div>

        {/* New check-out date */}
        <DatePicker 
          mode="single"
          label="New check-out date *"
          value={newCheckOut}
          onChange={handleCheckOutChange}
          minDate={minExtensionDate}
          bookedRanges={bookedRanges}
          closedRanges={closedRanges}
          placeholder="Select new check-out"
          error={errors.date}
        />

        {/* Extra nights indicator */}
        {extraNights > 0 && (
          <div className="flex items-center gap-2 -mt-2">
            <span className="text-xs text-ink-muted">Extension:</span>
            <span className="text-xs font-semibold text-primary">
              +{extraNights} night{extraNights !== 1 ? 's' : ''}
            </span>
          </div>
        )}

        {/* Extension fee for the extra nights */}
        <AmountInput 
          label="Extension fee for extra nights (₦)"
          value={extensionFee}
          onChange={setExtensionFee}
          error={errors.fee}
        />

        {/* Payment received for the extension */}
        <div>
          <AmountInput 
            label="Payment received now (₦)"
            value={paymentReceived}
            onChange={setPaymentReceived}
            placeholder="0 — leave empty if collecting later"
            error={errors.received}
          />
          <p className="text-xs text-ink-muted mt-1">
            Leave as 0 to add to the outstanding balance
          </p>
        </div>

        {/* Balance preview */}
        {extraNights > 0 && (
          <div className="bg-bg-secondary rounded-md px-4 py-3 flex flex-col gap-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-ink-muted">Current total amount</span>
              <span className="font-medium text-ink">{formatCurrency(booking.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-ink-muted">Current outstanding</span>
              <span className="font-medium text-success">
                {currBalance > 0 ? `${formatCurrency(currBalance)}` : '₦0'}
              </span>
            </div>
            <div className="h-px bg-line my-0.5" />
            <div className="flex justify-between text-sm">
              <span className="font-semibold text-ink">New total</span>
              <span className="font-bold text-ink">
               {formatCurrency(booking.totalAmount + (extensionFee || 0))}
              </span>
            </div>
          </div>
        )}

        {errors.general && <p className="text-sm text-danger">{errors.general}</p>}

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button 
            onClick={handleConfirm} 
            disabled={loading || !newCheckOut}
          >
            {loading ? 'Extending...' : 'Confirm extension'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default ExtendBookingModal;
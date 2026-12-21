import { useState, useEffect, useMemo, useRef } from "react";
import { useApp } from "../../hooks/useApp";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Input from "../ui/Input";
import PhoneInput from "../ui/PhoneInput";
import AmountInput from "../ui/AmountInput";
import TypeSelector from "./TypeSelector";
import DatePicker from "../ui/DatePicker";
import { getBookingType } from "../../config/bookingTypes";
import { calculateNights, todayStr } from "../../utils/dates";
import { getSuggestedAmount } from "../../services/settingsService";
import { checkConflict } from "../../services/bookingService";
import { formatNigerianPhone, getRawDigits } from "../../utils/phone";
import { getOutstandingBalance } from "../../utils/bookingHelpers";
import { formatCurrency } from "../../utils/currency";

const EMPTY_FORM = {
  guestName: '',
  guestPhone: '',
  typeKey: '',
  dateRange: { from: '', to: '' },
  totalAmount: '',
  initialPayment: '',
  notes: '',
};

const BookingModal = ({ booking, onSave, onClose }) => {
  const { bookings, closures, settings } = useApp();
  const isEditing = Boolean(booking);

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  // Shown in the form (as well as the persistent toast) when a save's outcome could not be confirmed
  const [saveWarning, setSaveWarning] = useState('');
  const saveWarningRef = useRef(null);

  useEffect(() => {
    if (saveWarning) saveWarningRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [saveWarning]);

  // Populate form in edit mode
  useEffect(() => {
    if (booking) {
      setForm({
        guestName: booking.guestName || '',
        guestPhone: formatNigerianPhone(booking.guestPhone || ''),
        typeKey: booking.typeKey || '',
        dateRange: { from: booking.checkIn || '', to: booking.checkOut || '' },
        totalAmount: booking.totalAmount || '',
        initialPayment: '',
        notes: booking.notes || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrors({});
  }, [booking]);

  const selectedType = getBookingType(form.typeKey);
  const selectedSections = selectedType?.sections || [];
  const nights = calculateNights(form.dateRange.from, form.dateRange.to);

  // Auto-suggest total amount only when booking type or nights change (new booking mode only)
  useEffect(() => {
    if (isEditing || !form.typeKey || nights <= 0) return;
    const suggested = getSuggestedAmount(form.typeKey, nights, settings.rates || {});
    if (suggested > 0) setForm(prev => ({ ...prev, totalAmount: suggested }))
  }, [form.typeKey, nights, isEditing, settings.rates]);

  // Blocked (booked & closed) date ranges for the date picker
  const bookedRanges = useMemo(() =>
    bookings
      .filter(b => {
        if (b.id === booking?.id) return false;  // exclude current booking if in edit mode
        return selectedSections.some(s => (b.sections || []).includes(s));
      })
      .map(b => ({ from: b.checkIn, to: b.checkOut })),
    [bookings, selectedSections, booking?.id]
  );

  // Only closures afftecting selected sections are included
  const closedRanges = useMemo(() => 
    closures
      .filter(c => selectedSections.includes(c.sectionId))
      .map(c => ({ from: c.fromDate, to: c.untilDate })),
    [closures, selectedSections]
  );

  const set = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  // Validation - builds an error object
  const validate = () => {
    const errs = {};
    if (!form.guestName.trim()) errs.guestName = 'Guest name is required'
    if (!form.typeKey) errs.typeKey  = 'Please select a booking type'
    if (!form.dateRange.from) errs.dateRange  = 'Please select a check-in date'
    if (!form.dateRange.to) errs.dateRange  = 'Please select a check-out date'
    if (nights <= 0) errs.dateRange  = 'Check-out must be after check-in'
    if (!form.totalAmount || Number(form.totalAmount) <= 0) errs.totalAmount = 'Please enter a valid total amount'
    // Business rule: every NEW booking needs an initial payment greater than ₦0 and no greater than the total.
    // Not applied when editing: the amount-paid field is not shown and existing payments are left unchanged.
    if (!isEditing) {
      const paid = Number(form.initialPayment);
      if (form.initialPayment === '' || !Number.isFinite(paid) || paid <= 0) {
        errs.initialPayment = 'Initial payment is required: enter an amount greater than ₦0.';
      } else if (paid > Number(form.totalAmount)) {
        errs.initialPayment = 'Initial payment cannot exceed the total amount.';
      }
    }
    return errs;
  };

  const handleSubmit = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setLoading(true);
    setSaveWarning('');

    try {
      const hasConflict = await checkConflict(
        form.typeKey,
        form.dateRange.from,
        form.dateRange.to,
        booking?.id
      );

      if (hasConflict) {
        setErrors(prev => ({ 
          ...prev, 
          dateRange: `Conflict — ${selectedType?.label} is unavailable for the selected dates`
        }));
        return;
      }

      const data = {
        guestName: form.guestName.trim(),
        guestPhone: getRawDigits(form.guestPhone),
        typeKey: form.typeKey,
        checkIn: form.dateRange.from,
        checkOut: form.dateRange.to,
        totalAmount: Number(form.totalAmount),
        initialPayment: Number(form.initialPayment) || 0,
        notes: form.notes.trim(),
      };

      const result = isEditing
        ? await onSave('edit', booking.id, data)
        : await onSave('add', null, data);

      if (result?.success) onClose();
      else if (result?.rollbackUnconfirmed) setSaveWarning(result.error);
    } catch (err) {
      console.error(err);
      setErrors(prev => ({
        ...prev, 
        dateRange: 'Unable to verify booking availability. Please try again.'
      }));
    } finally {
      setLoading(false);
    };
  };

  const outstandingBalance = booking ? getOutstandingBalance(booking) : 0;

  return (
    <Modal title={isEditing ? 'Edit Booking' : 'New Booking'} onClose={onClose} wide>
      <div className="flex flex-col gap-5">

        {/* Guest details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input 
            label="Guest name *"
            value={form.guestName}
            onChange={e => set('guestName', e.target.value)}
            placeholder="Full name"
            error={errors.guestName}
          />
          <PhoneInput 
            label="Phone number"
            value={form.guestPhone}
            onChange={val => set('guestPhone', val)}
            error={errors.guestPhone}
          />
        </div>

        {/* Booking type selector */}
        <TypeSelector 
          value={form.typeKey}
          onChange={val => set('typeKey', val)}
          error={errors.typeKey}
        />

        {/* Booking date range */}
        <div>
          <DatePicker 
            mode="range"
            rangeType="booking"
            label="Check-in → Check-out *"
            value={form.dateRange}
            onChange={val => set('dateRange', val)}
            // minDate={todayStr()}
            bookedRanges={bookedRanges}
            closedRanges={closedRanges}
            error={errors.dateRange}
          />
          {nights > 0 && (
            <p className="text-xs text-ink-muted mt-1.5">
              {nights} night{nights !== 1 ? 's' : ''}
            </p>
          )}
        </div>

        {/* Amounts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <AmountInput 
            label="Total amount (₦) *"
            value={form.totalAmount}
            onChange={val => set('totalAmount', val)}
            error={errors.totalAmount}
          />

          {!isEditing ? (
            <AmountInput 
              label="Amount paid (₦) *"
              value={form.initialPayment}
              onChange={val => set('initialPayment', val)}
              placeholder="1,000"
              error={errors.initialPayment}
            />
          ) : (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                Outstanding balance
              </label>
              <p 
                className={`
                  px-3 py-2.5 rounded border text-sm font-medium
                  ${outstandingBalance > 0
                    ? 'bg-danger-light border-danger-border text-danger'
                    : 'bg-success-light border-success-border text-success'
                  }
                `}
              >
                {outstandingBalance > 0
                  ? `${formatCurrency(outstandingBalance)} outstanding`
                  : 'Fully paid'}
              </p>
            </div>
          )}
        </div>

        {/* Notes */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
            Notes
          </label>
          <textarea 
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
            placeholder="Any special requests or notes..."
            rows={3}
            className="
              w-full bg-bg-card border border-line rounded
              px-3 py-2.5 text-sm text-ink resize-none placeholder:text-ink-faint
              focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-light
              transition-all duration-200
            "
          />
        </div>

        {/* Unconfirmed save outcome: the user must check before doing anything else */}
        {saveWarning && (
          <p
            ref={saveWarningRef}
            role="alert"
            className="text-sm text-danger bg-danger-light border border-danger-border rounded-md px-4 py-3 leading-relaxed"
          >
            {saveWarning}
          </p>
        )}

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading
              ? (isEditing ? 'Updating...' : 'Saving...')
              : (isEditing ? 'Update booking' : 'Save booking')
            }
          </Button>
        </div>

      </div>
    </Modal>
  )
}

export default BookingModal
// The component in this file is a currency input for Nigerian Naira, built on react-number-format.
// It displays whole-naira amounts with thousands separators while the user types.
// For example: user types 1000, input displays ₦1,000, and the parent stores the number 1000.
import { useState } from "react";
import { NumericFormat } from "react-number-format";

const PASTE_HINT = 'Paste a whole-naira amount, e.g. ₦25,000';

// A pasted amount is accepted only if it is an unambiguous whole-naira value:
// an optional ₦ or NGN, then digits with correct comma grouping (25,000) or no commas (25000),
// optionally followed by .0 or .00. Anything else (fractions, 25.000, 1e5, -5,000, 2,50,000, text) is rejected.
const WHOLE_NAIRA_PASTE = /^\s*(?:₦|NGN)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.0{1,2})?\s*$/i;

// Returns the pasted amount as a number, or null if it must be rejected
const parsePastedAmount = (text) => {
  const match = WHOLE_NAIRA_PASTE.exec(text);
  if (!match) return null;
  const amount = Number(match[1].replace(/,/g, ''));
  return Number.isSafeInteger(amount) ? amount : null;  // beyond this, JavaScript numbers lose precision
};

// Typed values must stay within the safe integer range (whole naira, no precision loss)
const isWithinSafeRange = ({ floatValue }) => floatValue === undefined || Number.isSafeInteger(floatValue);

const AmountInput = ({
  label,
  value,  // raw number or empty string - stored in parent state
  onChange,  // called with a number or an empty string, never formatted text
  placeholder = '1,000',
  error,
  disabled = false,
  className = '',
  ...props
}) => {
  const [pasteRejected, setPasteRejected] = useState(false);

  // Same coercion as before: the parent may hold a number or ''
  const numericValue = value === '' || value === null || value === undefined || Number.isNaN(Number(value))
    ? ''
    : Number(value);

  // Typing, deleting and cutting. Changes caused by the parent updating `value` (source 'prop') are ignored,
  // so programmatic updates (e.g. a suggested total) never echo back to the parent.
  const handleValueChange = (values, sourceInfo) => {
    if (sourceInfo.source !== 'event') return;
    setPasteRejected(false);
    onChange(values.floatValue ?? '');
  };

  // Pasting replaces the whole amount, and only if the pasted text is a valid whole-naira amount.
  // A rejected paste leaves the current value unchanged and shows a hint.
  const handlePaste = (e) => {
    e.preventDefault();
    const amount = parsePastedAmount(e.clipboardData.getData('text'));
    if (amount === null) {
      setPasteRejected(true);
      return;
    }
    setPasteRejected(false);
    onChange(amount);
  };

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
          {label}
        </label>
      )}

      <div className="relative">
        {/* ₦ prefix */}
        <span
          className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium
          text-ink-muted pointer-events-none select-none"
        >
          ₦
        </span>

        <NumericFormat
          type="text"
          inputMode="numeric"
          disabled={disabled}
          value={numericValue}
          thousandSeparator=","
          decimalScale={0}
          allowNegative={false}
          isAllowed={isWithinSafeRange}
          onValueChange={handleValueChange}
          onPaste={handlePaste}
          placeholder={placeholder}
          className={`
            w-full pl-7 pr-3 py-2.5 text-sm text-ink bg-bg-card
            border rounded placeholder:text-ink-faint focus:outline-none
            focus:border-primary focus:ring-2 focus:ring-primary-light
            transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed
            ${error || pasteRejected ? 'border-danger' : 'border-line'}
          `}
          {...props}
        />
      </div>

      {error && <span className="text-xs text-danger">{error}</span>}
      {pasteRejected && <span className="text-xs text-danger">{PASTE_HINT}</span>}
    </div>
  )
}

export default AmountInput;

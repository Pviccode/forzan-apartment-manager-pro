// The component in this file is a custom currency input for Nigerian Naira
// It automatically formats numbers with commas while the user types.
// For example: User types 1000, input displays ₦1,000, and parent store 1000.
import { useRef } from "react";

// ---- Helper functions ----
// This function coverts a number into Nigerian-style formatted text
// For example: formatWithCommas(1000) returns 1,000
const formatWithCommas = (num) => {
  if (num === '' || num === null || num === undefined) return '';
  return new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(num));
};

// This function removes everything that isn't digit
// For example: ₦1,500 becomes 1500
const extractRawNumber = (str) => {
  const digits = String(str).replace(/[^0-9]/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10);
  return isNaN(num) ? '' : num;
};


const AmountInput = ({
  label,
  value,  // raw number or empty string - stored in parent state
  onChange,
  placeholder = '1,000',
  error,
  disabled = false,
  className = '',
  ...props
}) => {
  const inputRef = useRef(null);  // stores a reference to the DOM input element. It is used later to control the cursor position in the input field

  // What the input field always shows - the formatted version of the raw value
  const displayValue = value !== '' && value !== undefined
    ? formatWithCommas(value)
    : ''
  
  const handleChange = (e) => {
    const input = e.target;
    const cursorPos = input.selectionStart;
    const rawTyped = input.value;

    // count digits before the cursor in the current display string
    const beforeCursor = rawTyped.slice(0, cursorPos);
    const digitsBeforeCursor = (beforeCursor.match(/\d/g) || []).length;

    // Extract raw number from what the user typed
    const raw = extractRawNumber(rawTyped);

    onChange(raw)  // tell parent state the new raw value

    // After React re-renders with the new formatted value,
    // restore the cursor to the correct position.
    // Why requestAnimationFrame -> because it waits until React updates the input, then it fixes the cursor position
    requestAnimationFrame(() => {
      if (!inputRef.current) return;

      const newFormatted = inputRef.current.value;

      if (raw === '') {
        inputRef.current.setSelectionRange(0, 0);
        return;
      }

      let digitCount = 0;
      let newCursor = newFormatted.length;

      for (let i = 0; i < newFormatted.length; i++) {
        if (/\d/.test(newFormatted[i])) {
          digitCount++;
          if (digitCount === digitsBeforeCursor) {
            newCursor = i + 1;
            break;
          }
        }
      }

      inputRef.current.setSelectionRange(newCursor, newCursor);
    });
  };

  const handleKeyDown = (e) => {
    const allowed = [
      'Backspace', 'Delete', 'Tab', 'Escape', 
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Home', 'End'
    ];

    if (allowed.includes(e.key)) return;  // if any of these keys is pressed, just return and the browser will handle it normally
    if (e.ctrlKey || e.metaKey) return;
    if (!/^\d$/.test(e.key)) e.preventDefault();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    const raw = extractRawNumber(pasted);
    onChange(raw);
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
        
        <input 
          ref={inputRef}
          type='text'
          inputMode="numeric"
          disabled={disabled}
          value={displayValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={placeholder}
          className={`
            w-full pl-7 pr-3 py-2.5 text-sm text-ink bg-bg-card
            border rounded placeholder:text-ink-faint focus:outline-none
            focus:border-primary focus:ring-2 focus:ring-primary-light
            transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed
            ${error ? 'border-danger' : 'border-line'}
          `}
          {...props}
        />
      </div>

      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  )
}

export default AmountInput;
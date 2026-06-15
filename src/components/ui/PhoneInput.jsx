// This is a phone input component that: Formats Nigerian phone numbers while the user types,
// prevents invalid characters, handles pasted numbers, validates basic Nigerian mobile numbers,
// preserves the cursor position while formatting, shows validation feedback.
import { useState, useRef } from "react";
import { Phone } from "lucide-react";
import { formatNigerianPhone, getRawDigits } from "../../utils/phone";

const isValidNigerianPhone = (digits) => {
  if (digits.length !== 11) return false;
  if (!digits.startsWith('0')) return false;
  // Second digit must be 7, 8, or 9 (mobile)
  return ['7', '8', '9'].includes(digits[1]);
};

const PhoneInput = ({
  label,
  value,  // formatted string e.g. "080 1234 5678"
  onChange,
  error,
  disabled = false,  // determines whether the phone input field can be interacted with (like typing, pasting, focusing)
  className = '',
  ...props
}) => {
  const [touched, setTouched] = useState(false);
  // The code below is used to restore cursor position after formatting
  // Without this, typing in the middle would be annoying because the cursor would jumb to the end.
  const inputRef = useRef(null);

  const handleChange = (e) => {
    const input = e.target;  // gets the input element
    const cursorPos = input.selectionStart;  // gets the cursor position before formatting
    const rawValue = input.value;

    // count digits before current cursor
    const digitsBeforeCursor = rawValue
      .slice(0, cursorPos)
      .replace(/\D/g, '').length;

    const formatted = formatNigerianPhone(rawValue);  // formats the phone number
    onChange(formatted);  // this sends the formatted value to the parent component

    // Restore cursor
    requestAnimationFrame(() => {
      if (!inputRef.current) return;

      let digitCount = 0;
      let newCursor = formatted.length;

      for (let i = 0; i < formatted.length; i++) {
        if (/\d/.test(formatted[i])) {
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

  // This function acts as a keyboard gatekeeper.
  // It decides which keys the user is allowed to press in your phone input.
  const handleKeyDown = (e) => {
    // Allow navigation and editing keys. These keys don't insert text. They just help the user navigate and edit
    const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (allowed.includes(e.key)) return;  // if any of these keys is pressed, just return and the browser will handle it normally

    // Allow keyboard shortcuts like Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X
    if (e.ctrlKey || e.metaKey) return;

    // This regex allows only digits and blocks everything else from being inserted
    // e.preventDefault() stops the key from being inserted into the input
    if (!/^\d$/.test(e.key)) e.preventDefault();
  };

  // This function controls what happens when the user pastes text into the phone input
  const handlePaste = (e) => {
    e.preventDefault();  // prevents the browser's default paste behavior
    const pasted = e.clipboardData.getData('text');  // get the pasted text
    const formatted = formatNigerianPhone(pasted);  // format the pasted text
    onChange(formatted);
  };

  const rawDigits = getRawDigits(value || '');  // extracts the raw digits. suppose the user typed 080 1234 5678, getRawDigits() transforms it to 08012345678
  const isValid = rawDigits.length === 0 || isValidNigerianPhone(rawDigits);  // check if the number is valid
  const showError = error || (touched && rawDigits.length > 0 && !isValidNigerianPhone(rawDigits))
  const errorMsg = error || (touched && rawDigits.length > 0 && !isValidNigerianPhone(rawDigits)
    ? 'Enter an 11-digit Nigerian phone number'
    : '')

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
          {label}
        </label>
      )}
      <div className="relative">
        <span
          className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none"
        >
          <Phone size={14} />
        </span>
        <input
          ref={inputRef}
          type="tel"
          disabled={disabled}
          value={value || ''}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onBlur={() => setTouched(true)}
          placeholder="080 1234 5678"
          maxLength={13}
          className={`
            w-full pl-9 pr-3 py-2.5 text-sm text-ink bg-bg-card border rounded
            placeholder:text-ink-faint focus:outline-none focus:border-primary
            focus:ring-2 focus:ring-primary-light transition-all duration-200
            disabled:opacity-40 disabled:cursor-not-allowed
            ${showError ? 'border-danger' : 'border-line'}
          `}
          {...props}
        />
        {/* Valid indicator */}
        {rawDigits.length === 11 && isValid && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-success font-medium">
            ✓
          </span>
        )}
      </div>
      {errorMsg && <span className="text-xs text-danger">{errorMsg}</span>}
    </div>
  )
}

export default PhoneInput;
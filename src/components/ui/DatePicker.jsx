// This file contains a DatePicker component built using the react-day-picker library
// ReactDOM.createPortal is used to render the calendar as a direct child of document.body
// so that it is never clipped by parent overflow:hidden or overflow:auto containers
import { useState, useRef, useEffect , useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { DayPicker } from 'react-day-picker';
import { CalendarDays, X } from "lucide-react";
import { formatDate } from "../../utils/dates";
import 'react-day-picker/dist/style.css';  // react-day-picker CSS — minimal, we can override with Tailwind classNames

// ---- Date picker helper functions ----
const toYMD = (date) => {
  if (!date) return '';
  // Convert Date -> YYYY-MM-DD string
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');

  return `${y}-${m}-${d}`
};

// This function converts a date string in my app's format (YYYY-MM-DD) into a JS Date object
const toDate = (str) => {
  if (!str) return;
  return new Date(str + 'T00:00:00');
};

// This creates a Date object representing today's date at exactly midnight
// Useful for date-only comparisons
const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// This function transforms date ranges into individual dates that can be looked up instantly
// bookings and closures are stored like this:
// [ { from: '2026-06-10', to: '2026-06-15' }, { from: '2026-06-20', to: '2026-06-22' }]
const buildDateSet = (ranges = [], excludeEndDate = false) => {
  const set = new Set();  // creates an empty set
  const todayTs = today().getTime();  // gets today's timestamp

  // Loop through every range
  ranges.forEach(({ from, to }) => {
    const start = toDate(from);
    const end = toDate(to);
    if (!start || !end) return;

    // skip ranges that are completely in the past
    if (end.getTime() < todayTs) return;

    const finalDate = new Date(end);

    if (excludeEndDate) {
      finalDate.setDate(finalDate.getDate() - 1)
    }

    // Start from whichever is later: the range start or today
    // This ensures that current can never start before today.
    const current = new Date(
      Math.max(start.getTime(), todayTs)
    );

    while (current <= finalDate) {
      set.add(toYMD(current));
      current.setDate(current.getDate() + 1);
    }
  });
  return set;
};

// This custom hook positions the calendar popover relative to the trigger button
// it measures the trigger's exact viewport position using getBoundingClientRect()
// and then decides whether the calendar should open above or below the trigger based on available space.
const usePopoverPosition = (triggerRef, calendarRef, open) => {
  const [position, setPosition] = useState({ top: 0, left: 0, openUpward: false });

  const compute = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    const calendarH = 320;;  // approx height of the calendar
    const calendarW = calendarRef.current?.offsetWidth || 288;  // approx width
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < calendarH && spaceAbove > spaceBelow;  // returns a boolean

    const top = openUpward
      ? rect.top + window.scrollY - calendarH - 6  // calendar appears above the button 
      : rect.bottom + window.scrollY + 6  // calendar appears below the button

    // Prevent overflowing the right edge of the viewport
    const rawLeft = rect.left + window.scrollX;
    const left = Math.min(rawLeft, window.innerWidth + window.scrollX - calendarW - 8);

    setPosition({ top, left: Math.max(8, left), openUpward });
  }, []);

  useEffect(() => {
    if (!open) return;
    compute();

    window.addEventListener('scroll', compute, true);
    window.addEventListener('resize', compute);

    return () => {
      window.removeEventListener('scroll', compute, true)
      window.removeEventListener('resize', compute)
    }
  }, [open, compute]);

  return position;
};

const DatePicker = ({
  mode = 'single',
  rangeType = 'booking',  // 'booking' | 'closure'
  label,
  value,
  onChange,  // called when user picks a date
  minDate,  // earliest date user is allowed to select
  maxDate,  // latest date user is allowed to select
  placeholder = 'Select date',
  error,
  disabled = false,
  className = '',

  // Arrays of { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' } objects
  bookedRanges = [],  // dates occupied by guest bookings
  closedRanges = [],  // manually closed dates
}) => {
  const [open, setOpen] = useState(false);  // tracks whether the calendar is open
  const calendarRef = useRef(null);  // references the outer DOM element and used to detect if the user clicked outside the date picker
  const triggerRef = useRef(null);
  const { top, left } = usePopoverPosition(triggerRef, calendarRef, open);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 640);  // tracks mobile layout

  // Build date sets for fast lookup in the custom day renderer
  // The useMemo hook ensures that rebuilds only occur when bookings change. Without it, every render would regenerate all booking dates
  const bookedSet = useMemo(() => {
    return buildDateSet(bookedRanges, true);
  }, [bookedRanges]);

  const closedSet = useMemo(() => {
    return buildDateSet(closedRanges, false);
  }, [closedRanges]);

  // All marked dates are disabled for selection
  const disabledDates = useMemo(() => {
    const allMarked = [...bookedSet, ...closedSet].map(str => toDate(str));
    return allMarked;
  }, [bookedSet, closedSet]);

  // This creates a DayPicker modifier object. DayPicker allows you to define custom states called modifiers.
  // For example: for every day in the calendar, DayPicker calls booked(date). 
  // If it returns true, DayPicker will apply that modifier's class or styling to that day. If it returns false, then DayPicker won't 
  const modifiers = useMemo(() => ({
    booked: function(date) {
      return bookedSet.has(toYMD(date));
    },
    closed: function(date) {
      return closedSet.has(toYMD(date));
    }
  }), [bookedSet, closedSet]);

  // Convert YYYY-MM-DD string -> Date object for DayPicker
  const selected = mode === 'range'
    ? {
        from: value?.from ? new Date(value.from + 'T00:00:00') : undefined,
        to: value?.to ? new Date(value.to + 'T00:00:00') : undefined
      }
    : value ? new Date(value + 'T00:00:00') : undefined;

  const fromDate = minDate ? new Date(minDate + 'T00:00:00') : undefined;
  const toDate_ = maxDate ? new Date(maxDate + 'T00:00:00') : undefined

  // Close calendar on Escape key press
  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', handleKey);
    return ()  => document.removeEventListener('keydown', handleKey);
  }, [open]);

  // Mobile detection
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // This function is run when a date is picked
  const handleSelect = (selection) => {
    if (!selection) return;

    if (mode === 'range') {
      onChange({
        from: selection.from ? toYMD(selection.from) : '',
        to: selection.to ? toYMD(selection.to) : '',
      });
      return;
    }

    // if calendar mode is single
    onChange(toYMD(selection));
    setOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange(mode === 'range' ? { from: '', to: '' } : '');
  };

  // This helper function decides what text should appear inside the DatePicker field
  const displayRange = () => {
    if (!value?.from) return placeholder;

    const sameDay = value.from === value.to;

    // User has clicked a start date but picker is still open
    if (open && sameDay) {
      return formatDate(value.from);
    }

    // Picker is closed and Incomplete booking range
    if (!open && sameDay && rangeType === 'booking') {
      return `${formatDate(value.from)} → Select checkout`;
    }
    
    // Single day closure
    if (!open && sameDay && rangeType === 'closure') {
      return `${formatDate(value.from)} → ${formatDate(value.to)}`;
    }

    // Multi-day range
    return `${formatDate(value.from)} → ${formatDate(value.to)}`;
  };

  const hasValue = mode === 'range'
    ? Boolean(value?.from || value?.to)
    : Boolean(value);

  // Calendar rendered via portal - rendered as direct child of document.body
  // Note: Calendar (z: 9999) — sits on top of the backdrop.
  const calendar = open ? createPortal(
    <>
      {/* Transparent backdrop - absorbs outside clicks */}
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 9998 }}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      {/* Calendar - above backdrop */}
      <div
        ref={calendarRef}
        data-datepicker-portal
        style={{ position: 'absolute', top, left, zIndex: 9999, maxHeight: '90vh', overflowY: 'auto' }}
        className="bg-bg-card border border-line rounded-lg shadow-lg p-3 max-w-[95vw]"
      >
        {/* Legend for visual cues - only shown when there are marked dates */}
        {(bookedRanges.length > 0 || closedRanges.length > 0) && (
          <div className="flex items-center gap-4 mb-3 pb-2 border-b border-line">
            {bookedRanges.length > 0 && (
              <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                <span 
                  style={{
                    display: 'inline-block',
                    width: 20,
                    height: 2,
                    background: '#DC2626',
                    borderRadius: 1,
                    opacity: 0.75,
                  }}
                />
                Booked
              </span>
            )}
            {closedRanges.length > 0 && (
              <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                <span
                  style={{
                    display: 'inline-block',
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#64748B',
                    lineHeight: 1,

                  }}
                >x</span>
                Closed
              </span>
            )}
          </div>
        )}

        <DayPicker 
          mode={mode}
          numberOfMonths={
            mode === 'range' 
              ? (isMobile ? 1 : 2)
              : 1
          }
          selected={selected}  // controls which date is currently selected
          onSelect={handleSelect}  // runs when the user clicks a date
          modifiers={modifiers}
          // This part tells DayPicker which CSS class to add when a modifier matches
          modifiersClassNames={{
            booked: 'rdp-booked',
            closed: 'rdp-closed',
          }}
          disabled={[
            ...(fromDate ? [{ before: fromDate }] : []),  // if minDate is provided, disables every date before fromDate
            ...(toDate_ ? [{ after: toDate_ }] : []),  // if maxDate is provided, disables every date after toDate
            ...disabledDates,
          ]}
          defaultMonth={  // controls which month is shown when the calendar first opens
            mode === 'range'
              ? selected?.from || fromDate
              : selected || fromDate
          }
        />
      </div>
    </>,
    document.body
  ): null;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
          {label}
        </label>
      )}

      {/* Trigger button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen(prev => !prev)}
        className={`
          w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left
          bg-bg-card border rounded transition-all duration-200
          disabled:opacity-40 disabled:cursor-not-allowed
          ${error
            ? 'border-danger'
            : open
              ? 'border-primary ring-2 ring-primary-light'
              : 'border-line hover:border-line-strong'
          }
        `}
      >
        <CalendarDays size={15} className="text-ink-faint shrink-0" />
        
        <span className={`flex-1 ${hasValue ? 'text-ink' : 'text-ink-faint'}`}>
          {mode === 'range'
            ? displayRange()
            : value
              ? formatDate(value)
              : placeholder 
          }
        </span>

        {hasValue && !disabled && (
          <span
            role="button" 
            onClick={handleClear} 
            className="text-ink-faint hover:text-danger transition-colors"
          >
            <X size={13} />
          </span>
        )}
      </button>

      {/* Calendar popover */}
      {calendar}

      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  )
}

export default DatePicker;



// Note: 
// * My version of react-day-picker immediately returns from and to as the same date on the first click
// * I used a Set in the buildDateSet function to ensure fast lookups and unique dates. 
// If i used an array: (After expanding booking ranges, you might have for e.g. ['2026-06-10', '2026-06-11', '2026-06-12'].
// So to check if a day is booked: bookedDates.includes('2026-06-12'). This works, but JavaScript may need to scan the array from the
// beginning until it finds the value.)
// If i used a Set: (We can do bookedSet.has('2026-06-12') and JavaScript can find it almost instantly.)
// * In TailwindCSS, the exclamation mark (!) before a utility class means 'important'
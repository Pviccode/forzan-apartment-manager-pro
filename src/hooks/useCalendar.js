// This hook is responsible for generating all the data needed to render the app's calendar view
import { useState, useMemo } from "react";
import { useApp } from "./useApp";

// This function checks: "Is this date occupied by this booking"
const bookingIncludesDate = (booking, date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const ci = new Date(booking.checkIn + 'T00:00:00');
  ci.setHours(0, 0, 0, 0);
  const co = new Date(booking.checkOut + 'T00:00:00');
  co.setHours(0, 0, 0, 0);
  return d >= ci && d < co;
};

// This function checks: "Is this date inside a closure period"
const closureIncludesDate = (closure, date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const fr = new Date(closure.fromDate + 'T00:00:00');
  fr.setHours(0, 0, 0, 0);
  const un = new Date(closure.untilDate + 'T00:00:00');
  un.setHours(0, 0, 0, 0);
  return d >= fr && d <= un;
};

const buildGrid = (year, month, bookings, closures) => {
  const firstDay = new Date(year, month, 1);  // first day of the month
  // This converts JavaScript's weekday numbering: Sun = 0, Mon = 1, Tue = 2 ...
  // into Mon = 0, Tue = 1, Wed = 2 ... so that the calendar grid starts with monday instead of sunday
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(firstDay);
  gridStart.setDate(gridStart.getDate() - startOffset);

  const cells = [];
  const todayStr = new Date().toISOString().split('T')[0];

  // Build 42 calendar cells. Even months that need only 35 cells still render 42 for consistency
  for (let i = 0; i < 42; i++) {
    // For each cell
    const date = new Date(gridStart);
    date.setDate(date.getDate() + i);

    const dateStr = date.toISOString().split('T')[0];
    const isCurrentMonth = date.getMonth() === month;

    // Attaching metadata to each cell
    cells.push({
      date,
      dateStr,
      day: date.getDate(),
      isCurrentMonth,
      isToday: dateStr === todayStr,
      isWeekend: date.getDay() === 0 || date.getDay() === 6,
      bookings: isCurrentMonth ? bookings.filter(b => bookingIncludesDate(b, date)) : [],
      closures: isCurrentMonth ? closures.filter(c => closureIncludesDate(c, date)) : [],
    });
  };
  return cells;
};

export const useCalendar = () => {
  const { bookings, closures } = useApp();
  const [current, setCurrent] = useState(() => {  // stores the current month and year
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const grid = useMemo(() => {
    return buildGrid(current.year, current.month, bookings, closures);
  }, [current.year, current.month, bookings, closures]);

  const monthLabel = new Date(current.year, current.month).toLocaleDateString('en-NG', {
    month: 'long', year: 'numeric'
  });

  const prevMonth = () => {
    setCurrent(prev => {
      const d = new Date(prev.year, prev.month - 1);
      return { year: d.getFullYear(), month: d.getMonth() }
    });
  };

  const nextMonth = () => {
    setCurrent(prev => {
      const d = new Date(prev.year, prev.month + 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const goToToday = () => {
    const now = new Date();
    setCurrent({ year: now.getFullYear(), month: now.getMonth() });
  };

  return {
    current,
    grid,
    monthLabel,
    prevMonth, nextMonth, goToToday
  };
}
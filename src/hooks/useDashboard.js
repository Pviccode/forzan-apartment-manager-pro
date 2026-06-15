// This file contains custom dashboard hooks that handle calculation logic in the Dashboard page.
// This keeps the Dashboard page component clean - it only handles layout, not maths
import { useMemo } from "react";
import { useApp } from './useApp';
import { 
  getCollectedForMonth,
  getExpectedForMonth,
  getBookingNightsInMonth,
  getBookingsByYear,
} from "../services/analyticsService";
import { getOutstandingBalance } from "../utils/bookingHelpers";


// ---- Dashboard page KPI cards ----
// This custom hook builds the dashboard summary cards
export const useDashboardKpis = () => {
  const { bookings } = useApp();

  // The use of useMemo here ensures that this calculation logic only reruns when bookings change 
  return useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    // calculate the current month collected and expected revenue
    const monthRevenue = getCollectedForMonth(bookings, year, month);
    const monthExpected = getExpectedForMonth(bookings, year, month);

    // count bookings that have any nights in this month
    const monthBookingsCount = bookings.filter(b => 
      getBookingNightsInMonth(b, year, month) > 0
    ).length;

    // calculate the current year collected and expected revenue
    // sums all monthly revenue so that cross-year bookings distribute correctly across years.
    let yearRevenue = 0;
    let yearExpected = 0;

    for (let month = 0; month < 12; month++) {
      yearRevenue += getCollectedForMonth(bookings, year, month);
      yearExpected += getExpectedForMonth(bookings, year, month);
    };

    // count bookings that have any nights in this year
    const yearBookingsCount = bookings.filter(b => {
      // checks if a booking occupies at least one night anywhere this year
      for (let month = 0; month < 12; month++) {
        if (getBookingNightsInMonth(b, year, month) > 0) {
          return true;  // once a matching month is found, stop checking further months and keep the booking in the filtered array
        }
      }
      return false;  // If all 12 months return 0 nights, then the booking doesn't belong to this year and is excluded. 
    }).length;

    // outstanding balance across all bookings in the system regardless of year.
    const outstandingTotal = bookings.reduce(
      (sum, booking) => sum + getOutstandingBalance(booking), 0
    );

    // number of bookings with outstanding balance
    const outstandingCount = bookings.filter(
      booking => getOutstandingBalance(booking) > 0
    ).length;

    return {
      monthRevenue,
      monthExpected,
      monthBookingsCount,
      yearRevenue,
      yearExpected,
      yearBookingsCount,
      outstandingTotal,
      outstandingCount,
    }

  }, [bookings]);
};

// This hook gives you the latest bookings list for UI display
// It sorts the bookings (newest comes first) and limits the result -> default is 5 bookings
export const useRecentBookings = (limit = 5) => {
  const { bookings } = useApp();

  return useMemo(() =>
    [...bookings]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit),
    [bookings, limit]
  );
};

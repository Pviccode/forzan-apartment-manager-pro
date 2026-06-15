// This file is the analytics engine of your app.
// It handles: monthly revenue calculation, occupancy calculations, section performance and so on.
import { getAmountPaid } from "../utils/bookingHelpers";

// This function returns an array of years that contain bookings, with the years sorted in descending order
export const getAvailableYears = (bookings) => {
  const current = new Date().getFullYear();
  // If there are no bookings yet, return the current year as a fallback. This prevents the UI from showing an empty year selector
  if (!bookings || bookings.length === 0) return [current];

  // uses Set to automatically remove duplicate years
  const years = new Set(
    bookings.map(b => new Date(b.checkIn + 'T00:00:00').getFullYear())
  );
  years.add(current);
  return [...years].sort((a, b) => b - a);  // Converts the Set back to an array and sorts it in descending order (newest year with bookings first)
};

// This function filters bookings and returns only the ones that overlap with a specific year.
// So, it correctly handles cross-year bookings
export const getBookingsByYear = (bookings, year) => {
  // creates the year boundaries
  const yearStart = new Date(`${year}-01-01T00:00:00`);
  const yearEnd = new Date(`${year + 1}-01-01T00:00:00`);

  return bookings.filter(b => {
    const checkIn = new Date(b.checkIn + 'T00:00:00');
    const checkOut = new Date(b.checkOut + 'T00:00:00');

    const overlapsYear = checkIn < yearEnd && checkOut > yearStart;
    return overlapsYear;
  });
};

// This function calculates and returns how many nights of a booking fall inside a specific month.
// It also handles bookings that span across month boundaries correctly.
export const getBookingNightsInMonth = (booking, targetYear, targetMonth) => {
  const checkIn = new Date(booking.checkIn + 'T00:00:00');
  const checkOut = new Date(booking.checkOut + 'T00:00:00');

  let nights = 0;
  const current = new Date(checkIn);

  // loops through every occupied night
  while (current < checkOut) {
    if (
      current.getFullYear() === targetYear &&
      current.getMonth() === targetMonth
    ) {
      nights++;
    }
    current.setDate(current.getDate() + 1);
  }

  return nights;
};

export const getBookingNightsInYear = (booking, targetYear) => {
  const checkIn = new Date(booking.checkIn + 'T00:00:00');
  const checkOut = new Date(booking.checkOut + 'T00:00:00');

  const yearStart = new Date(`${targetYear}-01-01T00:00:00`);
  const yearEnd = new Date(`${targetYear + 1}-01-01T00:00:00`);

  const overlapStart = checkIn > yearStart
    ? checkIn
    : yearStart;

  const overlapEnd = checkOut < yearEnd
    ? checkOut
    : yearEnd;

  if (overlapStart >= overlapEnd) {
    return 0;
  }

  const msPerDay = 1000 * 60 * 60 * 24;

  return Math.round(
    (overlapEnd - overlapStart) / msPerDay
  );
};

// This function calculates and returns actual money collected for a specific month
export const getCollectedForMonth = (bookings, targetYear, targetMonth) => {
  let revenue = 0;

  bookings.forEach(booking => {
    const totalNights = booking.nights || 1;
    const nightsInMonth = getBookingNightsInMonth(booking, targetYear, targetMonth);
    if (nightsInMonth === 0) return;

    const nightlyRate = getAmountPaid(booking) / totalNights;
    revenue += nightlyRate * nightsInMonth
  });

  return revenue;
};

// This function calculates and returns the expected revenue for a specific month
export const getExpectedForMonth = (bookings, targetYear, targetMonth) => {
  let revenue = 0;

  bookings.forEach(booking => {
    const totalNights = booking.nights || 1;
    const nightsInMonth = getBookingNightsInMonth(booking, targetYear, targetMonth);
    if (nightsInMonth === 0) return;

    const nightlyRate = (booking.totalAmount || 0) / totalNights;
    revenue += nightlyRate * nightsInMonth;
  });

  return revenue;
};

export const getCollectedForYear = (bookings, targetYear) => {
  let revenue = 0;

  bookings.forEach(booking => {
    const totalNights = booking.nights || 1;
    const nightsInYear = getBookingNightsInYear(booking, targetYear);

    if (nightsInYear === 0) return;

    const nightlyRate = getAmountPaid(booking) / totalNights;
    revenue += nightlyRate * nightsInYear;
  });

  return revenue;
};

export const getExpectedForYear = (bookings, targetYear) => {
  let revenue = 0;

  bookings.forEach(booking => {
    const totalNights = booking.nights || 1;
    const nightsInYear = getBookingNightsInYear(booking, targetYear);

    if (nightsInYear === 0) return;

    const nightlyRate = (booking.totalAmount || 0) / totalNights;
    revenue += nightlyRate * nightsInYear;
  });

  return revenue;
};

// This functions calculates the outstanding revenue for a specific month: expected - collected
export const getOutstandingForMonth = (bookings, targetYear, targetMonth) => {
  return (
    getExpectedForMonth(bookings, targetYear, targetMonth) -
    getCollectedForMonth(bookings, targetYear, targetMonth)
  );
};

// This function calculates and returns an array of 12 objects (one for each month) showing the revenue performance for the specified month.
export const getMonthlyRevenue = (bookings, year) => {
  const yearBookings = getBookingsByYear(bookings, year);

  // Array.from() creates an array of 12 months [0,1,2,....,12] to represent January to December
  // For each month, this logic calculates: collected revenue, expected revenue and booking count.
  return Array.from({ length: 12 }, (_, month) => {
    const collected = getCollectedForMonth(yearBookings, year, month);
    const expected = getExpectedForMonth(yearBookings, year, month);

    // Count bookings that have any nights in this month
    // This means bookings spanning months count in BOTH months
    const bookingCount = yearBookings.filter(b => 
      getBookingNightsInMonth(b, year, month) > 0
    ).length;

    return {
      month,
      label: new Date(year, month).toLocaleDateString('en-NG', { month: 'short' }),
      collected, 
      expected,
      bookings: bookingCount
    };
  });
};

// This function calculates revenue performance by section
// This logic splits revenue proportionally based on the base rate of each section. 
export const getRevenueBySection = (bookings, year, sections, rates = {}) => {
  const yearBookings = getBookingsByYear(bookings, year);

  // map section IDs -> base nightly rates
  const sectionRateMap = {
    'one-bed': rates['one-bed'] || 0,
    'two-bed': rates['one-bed'] || 0,
    'big-studio': rates['big-studio'] || 0,
    'small-studio': rates['one-bed'] || 0,
  };

  return Object.keys(sections).map(sectionId => {
    const sectionBookings = yearBookings.filter(b => {
      const secs = b.sections;
      return secs.includes(sectionId)
    });

    const revenue = sectionBookings.reduce((sum, booking) => {
      const secs = booking.sections;

      // For single-section bookings, use the typeKey rate because 'one-bed' and 'two-bed' both occupy the 'two-bed' section
      // but at different rates
      const getRateForSection = (secId, booking) => {
        if (secs.length === 1 & booking.typeKey) {
          // e.g. typeKey = 'one-bed' -> use rates['one-bed']
          // e.g. typeKey = 'two-bed' -> use rates['two-bed']
          return sectionRateMap[booking.typeKey] || sectionRateMap[secId] || 0;
        }
        return sectionRateMap[secId] || 0;
      };

      // Total base value of all sections in this booking
      const totalBaseValue = secs.reduce((s, secId) => {
        return s + getRateForSection(secId, booking);
      }, 0);

      // Fallback: if all rates are 0, split equally to avoid division by zero
      if (totalBaseValue <= 0) {
        return sum + (getAmountPaid(booking) / secs.length);
      }

      const sectionBaseValue = getRateForSection(sectionId, booking);
      const share = sectionBaseValue / totalBaseValue;  // proportional share
      const attributedRevenue = getAmountPaid(booking) * share;  // revenue attributed by a booking to this section
      return sum + attributedRevenue;
    }, 0);

    return {
      sectionId,
      label: sections[sectionId].label,
      color: sections[sectionId].color,
      revenue,
      bookings: sectionBookings.length,
    };
  });

};

// This function creates a KPI summary for a specific year. 
// It returns a single object with all the KPIs for the analytics dashboard
// Some of the KPIs calculated: totalRevenue, totalExpected, totalOutstanding, avgNights and so on.
export const getYearSummary = (bookings, year, sections) => {
  const yearBookings = getBookingsByYear(bookings, year);

  // Use proportional monthly calculations so that cross-year bookings are distributed correctly
  const monthly = getMonthlyRevenue(bookings, year);

  const totalRevenue = monthly.reduce((sum, m) =>
    sum + m.collected, 0
  );

  const totalExpected = monthly.reduce((sum, m) =>
    sum + m.expected, 0 
  );

  const totalOutstanding = totalExpected - totalRevenue;

  // Calculates the average length of stay (ALOS) per booking for the year
  // For each booking: it calculates only nights inside target year, sums them and averages them
  const avgNights = yearBookings.length > 0
    ? yearBookings.reduce((sum, booking) => {
        let nightsInYear = 0;

        // Loops through all months in the year. JS months are 0-11
        for (let month = 0; month < 12; month++) {
          nightsInYear += getBookingNightsInMonth(booking, year, month);
        }
        
        return sum + nightsInYear
    }, 0) / yearBookings.length
    : 0

  // Calculates the month with the highest revenue for the year
  const bestMonth = monthly.reduce((best, m) => {
    return m.collected > best.collected ? m : best
  }, { collected: 0, label: '—' });

  // Calculates the section with the highest revenue for the year
  const sectionData = getRevenueBySection(bookings, year, sections);
  const bestSection = sectionData.reduce((best, s) => {
    return s.revenue > best.revenue ? s : best
  }, { revenue: 0, label: '—' });

  return {
    totalRevenue,
    totalExpected,
    totalOutstanding,
    totalBookings: yearBookings.length,
    avgNights: Number(avgNights.toFixed(1)),  // rounded to 1 decimal place
    bestMonth,
    bestSection,
  };
};

// This function calculates the occupancy rate for each section for a specified year.
// Occupancy rate (also called Occupancy Percentage) measures how full your property (or a section of it) is over a specific period.
// It shows how much (in percentage) of the available rooms or nights were actually booked and occupied during a specific period.
// This function returns: the occupancy data month by month for each section and the yearly total occupancy rate for each section
export const getOccupancyBySection = (bookings, year, sections) => {
  const yearBookings = getBookingsByYear(bookings, year);

  // For each section
  return Object.keys(sections).map(sectionId => {
    const sectionBookings = yearBookings.filter(b => {
      const secs = b.sections;
      return secs.includes(sectionId);
    });

    // creates 12 months occupancy data for each section
    const monthlyOccupancy = Array.from({ length: 12 }, (_, month) => {
      const daysInMonth = new Date(year, month + 1, 0).getDate();  // gets the total number of days in a month
      const monthStart = new Date(year, month, 1);
      const monthEnd = new Date(year, month + 1, 1);

      monthStart.setHours(0, 0, 0, 0);
      monthEnd.setHours(0, 0, 0, 0);

      // For each booking in the section, the logic below:
      // Calculates how many nights of that booking fall inside the current month
      // Handles bookings that start and end in the same month, start in a previous month and continue into this month, start in this month and continue into the next month.
      let nightsBooked = 0;

      sectionBookings.forEach(b => {
        const checkIn = new Date(b.checkIn + 'T00:00:00');
        const checkOut = new Date(b.checkOut + 'T00:00:00');

        checkIn.setHours(0, 0, 0, 0);
        checkOut.setHours(0, 0, 0, 0);

        // Find the overlapping period between a booking and this month. If there is any overlap, calculate how many nights fall in that overlap and add those nights to nightsBooked for that month.
        // Real-word example:
        // 1. Example 1: Booking ends after the month -> Year = 2025, Month we are checking = March (month = 2), So monthStart = 1 March 2025 and monthEnd = midnight(00:00:00, the very start) of 1 April 2025
        // One booking: checkIn = 25 March 2025, checkOut = 8 April 2025. This booking lasts 14 nights in total (25 March - 8 April). Now overlapStart (25 Mar) < overlapEnd (1 Apr) -> Yes, there is overlap
        // nightsBooked = (1 Apr - 25 Mar) / (one day in milliseconds) = 6 nights. So this booking contributes 6 nights to March's occupancy. The remaining 8 nights of this booking will be counted in April when we process April
        // 2. Example 2: Booking starts before the month -> Year = 2025, Month we are checking = March (month = 2), So monthStart = 1 March 2025 and monthEnd = midnight(the very start) of 1 April 2025
        // One booking: checkIn = 28 Feb 2025, checkOut = 10 Mar 2025. This booking lasts 10 nights in total (25 March - 10 Mar). Now overlapStart (1 Mar) < overlapEnd (10 Mar) -> Yes, there is overlap
        // nightsBooked = (10 Mar - 1 Mar) / (one day in milliseconds) = 9 nights. So this booking contributes 9 nights to March's occupancy. The remaining 1 night of this booking will be conunted in Feb when we process Feb
        // 3. Example 3: Booking completely inside the month -> Year = 2025, Month we are checking = March (month = 2), So monthStart = 1 March 2025 and monthEnd = midnight(the very start) of 1 April 2025
        // One booking: checkIn = 10 March 2025, checkOut = 15 March 2025. This booking lasts 5 nights in total (10 March - 15 March). Now overlapStart (10 Mar) < overlapEnd (15 Mar) -> Yes, the booking overlaps with this month
        // nightsBooked = (10 Mar - 15 Mar) / (one day in milliseconds) = 5 nights. So this booking contributes 5 nights to March's occupancy.
        // Example 4: No overlap -> Year = 2025, Month we are checking = March (month = 2), So monthStart = 1 March 2025 and monthEnd = 31 March 2025
        // One booking: checkIn = 15 Feb 2025, checkOut = 28 Feb 2025. This booking lasts 13 nights in total (15 feb - 28 feb). Now overlapStart (1 Mar) < overlapEnd (28 Feb) -> No overlap, the if condition fails and 0 nights is added to March
        const overlapStart = new Date(
          Math.max(checkIn.getTime(), monthStart.getTime())
        );

        const overlapEnd = new Date(
          Math.min(checkOut.getTime(), monthEnd.getTime())
        );

        if (overlapStart < overlapEnd) {
          const nights = Math.floor(
            (overlapEnd - overlapStart) / (1000 * 60 * 60 * 24)
          );
          nightsBooked += nights;
        }
      });

      // Each month returns
      return {
        month,
        label: new Date(year, month).toLocaleDateString('en-NG', { month: 'short' }),
        nightsBooked,
        daysInMonth,
        occupancyRate: daysInMonth > 0
          ? Math.round((nightsBooked / daysInMonth) * 100)
          : 0,
      }
    });

    // sums up all nights booked across the 12 months
    const totalNightsBooked = monthlyOccupancy.reduce((sum, m) => sum + m.nightsBooked, 0);

    // sums up all available nights in the year (365 or 366)
    const totalAvailableNights = monthlyOccupancy.reduce((sum, m) => sum + m.daysInMonth, 0);

    // Calculates the overall yearly occupancy rate (in percentage) for that section
    const yearlyOccupancyRate = totalAvailableNights > 0
      ? Math.round((totalNightsBooked / totalAvailableNights) * 100)
      : 0

    return {
      sectionId,
      label: sections[sectionId].label,
      color: sections[sectionId].color,
      monthlyOccupancy,
      totalNightsBooked,
      totalAvailableNights,
      yearlyOccupancyRate,
    };
  });
};
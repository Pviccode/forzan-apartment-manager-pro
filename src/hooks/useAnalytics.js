// This file contains a custom hook that prepares all the data needed by the Analytics page
import { useState, useMemo } from "react";
import { useApp } from "./useApp";
import { SECTIONS } from '../config/sections';
import {
  getAvailableYears,
  getYearSummary,
  getMonthlyRevenue,
  getRevenueBySection,
  getOccupancyBySection,
} from '../services/analyticsService';

export const useAnalytics = () => {
  const { bookings, settings } = useApp();
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());  // tracks the selected year

  // The callback function returns an array of years with bookings
  // This is useful for a year dropdown
  const availableYears = useMemo(
    () => getAvailableYears(),
    [bookings]
  );

  // The callback function returns the overall statistics (like total revenue, total outstanding and so on) for a selected year
  const summary = useMemo(
    () => getYearSummary(bookings, selectedYear, SECTIONS),
    [bookings, selectedYear]
  );

  // The callback function returns an array of 12 objects (one for each month)
  // Each object shows the revenue performance for a month in the selected year
  const monthlyRevenue = useMemo(
    () => getMonthlyRevenue(bookings, selectedYear),
    [bookings, selectedYear]
  );

  // The callback function returns an array of objects (one for each section)
  // Each object shows the revenue performance for a section in the selected year
  const revenueBySection = useMemo(
    () => getRevenueBySection(bookings, selectedYear, SECTIONS, settings.rates || {}),
    [bookings, selectedYear, settings.rates]
  );

  // The callback function returns an array of objects (one for each section)
  // Each object shows the occupancy rate for each section in the selected year
  const occupancyBySection = useMemo(
    () => getOccupancyBySection(bookings, selectedYear, SECTIONS),
    [bookings, selectedYear]
  );

  return {
    selectedYear, setSelectedYear,
    availableYears,
    summary,
    monthlyRevenue,
    revenueBySection, occupancyBySection,
  };
};
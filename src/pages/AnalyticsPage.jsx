import { TrendingUp, AlertCircle, CalendarDays, Star } from "lucide-react";
import { useApp } from '../hooks/useApp';
import { useAnalytics } from "../hooks/useAnalytics";
import { formatCurrency } from '../utils/currency';
import KpiCard from "../components/ui/KpiCard";
import SectionCard from "../components/ui/SectionCard";
import RevenueChart from "../components/analytics/RevenueChart";
import SectionBreakdown from "../components/analytics/SectionBreakdown";
import OccupancyGrid from "../components/analytics/OccupancyGrid";

const AnalyticsPage = () => {
  const { loading } = useApp();
  const {
    selectedYear, setSelectedYear,
    availableYears, summary,
    monthlyRevenue,
    revenueBySection, occupancyBySection
  } = useAnalytics();

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-100">
        <div className="text-ink-muted text-sm">Loading analytics...</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl">

      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h2 className="font-heading text-3xl font-semibold text-ink tracking-tight">Analytics</h2>
          <p className="text-sm text-ink-muted mt-1">Revenue, occupancy and performance insights</p>
        </div>
        <select
          value={selectedYear}
          onChange={e => setSelectedYear(Number(e.target.value))}
          className="px-4 py-2 text-sm font-medium bg-bg-card border border-line rounded-md 
          focus:outline-none focus:border-primary cursor-pointer"
        >
          {availableYears.map(yr => (
            <option key={yr} value={yr}>{yr}</option>
          ))}
        </select>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard 
          label="Total revenue"
          value={formatCurrency(summary.totalRevenue)}
          sub={`${summary.totalBookings} booking${summary.totalBookings !== 1 ? 's' : ''} in ${selectedYear}`}
          icon={TrendingUp}
          variant="primary"
        />
        <KpiCard
          label="Outstanding"
          value={formatCurrency(summary.totalOutstanding)}
          sub="Across all bookings this year"
          icon={AlertCircle}
          variant={summary.totalOutstanding > 0 ? 'alert' : 'default'}
        />
        <KpiCard
          label="Avg stay duration"
          value={`${summary.avgNights} nights`}
          sub="Average per booking"
          icon={CalendarDays}
        />
        <KpiCard 
          label="Best month"
          value={summary.bestMonth.label || '—'}
          sub={summary.bestMonth.collected > 0 ? formatCurrency(summary.bestMonth.collected) : 'No data yet'}
          icon={Star}
          variant="primary"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <SectionCard title="Monthly Revenue" className="lg:col-span-2">
          <p className="text-xs text-ink-muted mb-4">
            Collected vs expected revenue per month.
            Bookings spanning multiple months are split proportionally by night.
          </p>
          <RevenueChart data={monthlyRevenue} />
        </SectionCard>

        <SectionCard title="Revenue by Section">
          <p className="text-xs text-ink-muted mb-4">
            Revenue attributed to each section based on configured nightly rates
          </p>
          <SectionBreakdown data={revenueBySection} />
        </SectionCard>
      </div>

      {/* Occupancy */}
      <SectionCard title="Occupancy Rates">
        <p className="text-xs text-ink-muted mb-5">
          Percentage of available nights booked per section.
          Green = 70%+ · Amber = 40–70% · Red = below 40%.
        </p>
        <OccupancyGrid data={occupancyBySection} />
      </SectionCard>
    </div>
  )
}

export default AnalyticsPage;
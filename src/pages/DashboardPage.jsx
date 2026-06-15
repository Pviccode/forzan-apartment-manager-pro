import { useNavigate } from "react-router-dom";
import { TrendingUp, AlertCircle, DoorOpen, Coins  } from "lucide-react";
import { useApp } from "../hooks/useApp";
import { useDashboardKpis } from "../hooks/useDashboard";
import { formatCurrency } from "../utils/currency";
import KpiCard from "../components/ui/KpiCard";
import SectionCard from "../components/ui/SectionCard";
import AvailabilityBoard from "../components/availability/AvailabilityBoard";
import RecentBookings from "../components/bookings/RecentBookings";
import Button from "../components/ui/Button";

const DashboardPage = () => {
  const { loading } = useApp();
  const kpis = useDashboardKpis();
  const navigate = useNavigate();

  const dateStr = new Date().toLocaleDateString('en-NG', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-100">
        <div className="text-ink-muted text-sm">Loading dashboard...</div>
      </div>
    )
  }
  return (
    <div className="p-6 max-w-7xl">

      {/* Page header */}
      <div className="mb-6">
        <h2 className="font-heading text-3xl font-semibold text-ink tracking-tight">
          Dashboard
        </h2>
        <p className="text-sm text-ink-muted mt-1">{dateStr}</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard 
          label="This month's revenue"
          value={formatCurrency(kpis.monthRevenue)}
          sub={`${kpis.monthBookingsCount} booking record${kpis.monthBookingsCount !== 1 ? 's' : ''} so far this month`}
          icon={TrendingUp}
          variant="primary"
        />
        <KpiCard
          label="Outstanding payments"
          value={formatCurrency(kpis.outstandingTotal)}
          sub={`${kpis.outstandingCount} booking record${kpis.outstandingCount !== 1 ? 's' : ''} with outstanding balance`}
          icon={AlertCircle}
          variant={kpis.outstandingTotal > 0 ? 'alert' : 'default'}
        />
        <KpiCard
          label="Sections occupied"
          value="—"
          sub="Currently occupied"
          icon={DoorOpen}
        />
        <KpiCard
          label="This year's revenue"
          value={formatCurrency(kpis.yearRevenue)}
          sub={`${kpis.yearBookingsCount} booking record${kpis.yearBookingsCount !== 1 ? 's' : ''} so far this year`}
          icon={Coins}
          variant="primary"
        />
      </div>

      {/* Availability board */}
      <SectionCard title="Live Availability" className="mb-6">
        <AvailabilityBoard />
      </SectionCard>

      {/* Recent bookings */}
      <SectionCard
        title="Recent Bookings"
        headerRight={
          <Button variant="ghost" size="sm" onClick={() => navigate('/bookings')}>
            View all
          </Button>
        }
      >
        <RecentBookings />
      </SectionCard>
    </div>
  )
}

export default DashboardPage;
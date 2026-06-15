import { Banknote, AlertCircle, TrendingUp, Percent } from "lucide-react";
import { usePayments } from "../hooks/usePayments";
import { useApp } from "../hooks/useApp";
import KpiCard from "../components/ui/KpiCard";
import SectionCard from "../components/ui/SectionCard";
import PaymentModal from "../components/payments/PaymentModal";
import OutstandingList from "../components/payments/OutstandingList";
import PaymentHistoryTable from "../components/payments/PaymentHistoryTable";
import { formatCurrency } from "../utils/currency";

const PaymentsPage = () => {
  const { loading } = useApp();
  const {
    kpis, outstandingBookings, allPayments, 
    paymentBooking, setPaymentBooking, recordPayment 
  } = usePayments();

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-100">
        <p className="text-ink-muted text-sm">Loading payments...</p>
      </div>
    )
  }
  
  return (
    <div className="p-6 max-w-7xl">
      <div className="mb-6">
        <h2 className="font-heading text-3xl font-semibold text-ink tracking-tight">Payments</h2>
        <p className="text-sm text-ink-muted mt-1">{allPayments.length} payment{allPayments.length !== 1 ? 's' : ''} recorded total</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard 
          label="Total collected" 
          value={formatCurrency(kpis.totalCollected)} 
          sub="Across all bookings"
        />
        <KpiCard 
          label="Total outstanding" 
          value={formatCurrency(kpis.totalOutstanding)} 
          sub={`${outstandingBookings.length} booking${outstandingBookings.length !== 1 ? 's' : ''} with balance`}
          icon={AlertCircle}
          variant={kpis.totalOutstanding > 0 ? 'alert' : 'default'}
        />
        <KpiCard 
          label="Total expected"   
          value={formatCurrency(kpis.totalExpected)}    
          sub="Sum of all booking amounts"                                               
          icon={TrendingUp}
        />
        <KpiCard 
          label="Collection rate"
          value={`${kpis.collectionRate}%`}
          sub="Of expected revenue collected"
          icon={Percent}
          variant={kpis.collectionRate >= 80 ? 'primary' : 'default'}
        />
      </div>

      <SectionCard title={`Outstanding Payments (${outstandingBookings.length})`} className="mb-6">
        <OutstandingList bookings={outstandingBookings} onPay={setPaymentBooking} />
      </SectionCard>

      <SectionCard title="Payment History">
        <PaymentHistoryTable payments={allPayments} />
      </SectionCard>

      {paymentBooking && (
        <PaymentModal booking={paymentBooking} onSave={recordPayment} onClose={() => setPaymentBooking(null)} />
      )}
    </div>
  )
}

export default PaymentsPage;
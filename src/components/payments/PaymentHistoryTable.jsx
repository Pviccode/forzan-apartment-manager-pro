import TypeBadge from "../ui/TypeBadge";
import { formatCurrency } from "../../utils/currency";

const PaymentHistoryTable = ({ payments }) => {
  if (payments.length === 0) {
    return <p className="text-sm text-ink-faint text-center py-8">No payments recorded yet.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-140">
        <thead>
          <tr className="border-b border-line bg-bg-secondary">
            {['Guest', 'Amount', 'Payment Type', 'Recorded'].map((h, i) => (
              <th key={i} className="px-4 py-2.5 text-left text-xs font-semibold text-ink-muted uppercase tracking-wider">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {payments.map(payment => (
            <tr key={payment.id} className="border-b border-line hover:bg-bg-hover transition-colors">
              <td className="flex gap-2 px-4 py-3 text-sm font-medium text-ink">
                <span>{payment.guestName}</span>
                <TypeBadge typeKey={payment.typeKey} size="sm" />
              </td>
              <td className="px-4 py-3 text-sm font-semibold text-success">+ {formatCurrency(payment.amount)}</td>
              <td className="px-4 py-3 text-sm text-ink-muted">{payment.paymentType || '—'}</td>
              <td className="px-4 py-3 text-xs text-ink-muted">
                {payment.recordedAt
                  ? new Date(payment.recordedAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
                  : '—'
                }
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default PaymentHistoryTable;
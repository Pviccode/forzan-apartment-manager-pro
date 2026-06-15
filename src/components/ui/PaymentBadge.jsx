
const PaymentBadge = ({ status }) => {
  if (status === 'paid') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-success-light text-success">
        Paid
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-warning-light text-warning">
      Part paid
    </span>
  )
}

export default PaymentBadge;
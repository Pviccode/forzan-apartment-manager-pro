import BookingRow from "./BookingRow";

const HEADERS = [
  { label: 'Guest', className: '' },
  { label: 'Booking Type', className: '' },
  { label: 'Check-in', className: '' },
  { label: 'Check-out', className: '' },
  { label: 'Nights', className: 'text-center' },
  { label: 'Amount', className: '' },
  { label: 'Status', className: '' },
  { label: '', className: 'w-12' },
];

const BookingsTable = ({ bookings, onRowClick, onEdit, onPay, onDelete }) => {
  if (bookings.length === 0) {
    return (
      <div className="text-center py-16 text-ink-faint text-sm">
        No bookings match your filters.
      </div>
    );
  }
  
  const sorted = [...bookings].sort(
    (a, b) => new Date(b.checkIn) - new Date(a.checkIn)
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-180">
        <thead>
          <tr className="border-b border-line bg-bg-secondary">
            {HEADERS.map((h, i) => (
              <th
                key={i}
                className={`
                  px-4 py-2.5 text-left text-xs font-semibold
                  text-ink-muted uppercase tracking-wider
                  ${h.className}
                `}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map(booking => (
            <BookingRow 
              key={booking.id}
              booking={booking}
              onRowClick={onRowClick}
              onEdit={onEdit}
              onPay={onPay}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default BookingsTable;
import { useNavigate } from "react-router-dom";
import { useRecentBookings } from "../../hooks/useDashboard";
import { SECTIONS } from '../../config/sections';
import { formatCurrency } from "../../utils/currency";
import { formatDateShort } from "../../utils/dates";
import TypeBadge from "../ui/TypeBadge";

const RecentBookings = () => {
  const bookings = useRecentBookings(5);
  const navigate = useNavigate();

  if (bookings.length === 0) {
    return (
      <p className="text-sm text-ink-faint text-center py-10">
        No bookings yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col divide-y divide-line">
      {bookings.map(booking => {
        const sections = booking.sections || [];
        const dotColor = SECTIONS[sections[0]]?.color || '#999';

        return (
          <div 
            key={booking.id}
            className="flex items-center gap-3 py-3 cursor-pointer hover:bg-bg-hover
            -mx-4 px-4 rounded transition-colors duration-150"
            onClick={() => navigate('/bookings')}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: dotColor }}
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-ink truncate">
                  {booking.guestName}
                </span>
                <TypeBadge typeKey={booking.typeKey} size="sm" />
              </div>
              <div className="text-xs text-ink-muted mt-0.5">
                {formatDateShort(booking.checkIn)} → {formatDateShort(booking.checkOut)}
              </div>
            </div>

            <span className="text-sm font-semibold text-primary shrink-0">
              {formatCurrency(booking.totalAmount)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default RecentBookings;
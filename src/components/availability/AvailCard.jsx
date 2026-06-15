import { Lock, LockOpen } from "lucide-react";
import Button from "../ui/Button";
import TypeBadge from "../ui/TypeBadge";
import RoomIndicators from "./RoomIndicators";
import { formatDate } from "../../utils/dates";

const CARD_BORDER = {
  available: 'border-line',
  occupied: 'border-danger-border',
  'checkout-tomorrow': 'border-warning-border',
  closed: 'border-closed-border',
};

const BADGE_STYLE = {
  available: 'bg-success-light text-success',
  occupied: 'bg-danger-light text-danger',
  'checkout-tomorrow': 'bg-warning-light text-warning',
  closed: 'bg-closed-light text-closed',
}

const BADGE_LABEL = {
  available: 'Available',
  occupied: 'Occupied',
  'checkout-tomorrow': 'Checking out tomorrow',
  closed: 'Closed',
}

const AvailCard = ({
  label,
  color,
  status,
  booking,
  closure,
  nextBooking,
  onClose,
  onReopen,
  isTwoBed = false,
}) => {
  return (
    <div
      className={`
        rounded-lg border p-4 bg-bg flex flex-col gap-2 transition-all duration-200
        ${CARD_BORDER[status] || 'border-line'}
      `}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span 
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: color }}
          />
          <span className="text-sm font-semibold text-ink">{label}</span>
        </div>
        <span className={`text-xs font-semibold px-2 py-0.5 rounded ${BADGE_STYLE[status] || ''}`}>
          {BADGE_LABEL[status] || status}
        </span>
      </div>

      {/* Detail */}
      <div className="text-xs text-ink-muted min-h-8">
        {status === 'closed' && closure && (
          <span className="flex items-center gap-1 text-closed">
            <Lock size={11} />
            {closure.reason || 'Manually closed'} · until {formatDate(closure.untilDate)}
          </span>
        )}

        {(status === 'occupied' || status === 'checkout-tomorrow') && booking && (
          <>
            <span className="font-medium text-ink">{booking.guestName}</span>
            <TypeBadge typeKey={booking.typeKey} size="sm" className="ml-1.5" />
            <br />
            {status === 'checkout-tomorrow'
              ? <span className="text-warning">Due out tomorrow morning</span>
              : <span>Checks out {formatDate(booking.checkOut)}</span>
            }
          </>
        )}

        {status === 'available' && (
          nextBooking
            ? <span>Next: <span className="text-ink font-medium">{nextBooking.guestName}</span> on {formatDate(nextBooking.checkIn)}</span>
            : <span className="text-ink-faint">No upcoming bookings</span>
        )}
      </div>

      {/* Room indicators - Two-Bed unit only */}
      {isTwoBed && (
        <RoomIndicators 
          booking={booking}
          closure={closure}
          sectionStatus={status}
        />
      )}

      {/* Actions */}
      <div className="flex gap-2 mt-1">
        {status === 'closed' && closure ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => onReopen(closure.id)}
            className="w-full"
          >
            <LockOpen size={12} />
            Reopen section
          </Button>
        ) : status === 'available' ? (
          <Button
            variant="warning"
            size="xs"
            onClick={onClose}
            className="w-full"
          >
            <Lock size={12} />
            Close section
          </Button>
        ) : null}
      </div>
    </div>
  )
}

export default AvailCard;
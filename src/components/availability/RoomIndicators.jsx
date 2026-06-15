import { BedSingle } from "lucide-react";

const RoomIndicator = ({ label, status }) => {
  const styles = {
    free: 'border-line bg-bg-card text-ink-muted',
    occupied: 'border-danger-border bg-danger-light text-danger',
    closed: 'border-closed-border bg-closed-light text-closed',
  }

  const pillStyles = {
    free: 'bg-success-light text-success',
    occupied: 'bg-danger-light text-danger',
    closed: 'bg-closed-light text-closed',
  }

  const pillLabels = {
    free: 'Free',
    occupied: 'Occupied',
    closed: 'Closed',
  }

  return (
    <div
      className={`
        flex items-center gap-2 flex-1 px-2 py-1.5 rounded border
        text-s transition-all duration-200 ${styles[status]}
      `}
    >
      <BedSingle size={13} className="shrink-0" />
      <span className="flex-1 font-medium text-sm">{label}</span>
      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${pillStyles[status]}`}>
        {pillLabels[status]}
      </span>
    </div>
  );
};

const RoomIndicators = ({ booking, closure, sectionStatus }) => {
  let room1 = 'free';
  let room2 = 'free';

  if (closure && sectionStatus === 'available') {
    room1 = 'closed';
    room2 = 'closed';
  } else if (sectionStatus !== 'available') {
    if (booking?.isPartial) {
      room1 = 'occupied';
      room2 = 'closed';
    } else {
      room1 = 'occupied';
      room2 = 'occupied';
    }
  }

  return (
    <div className="flex gap-1.5 pt-2 mt-1 border-t border-line">
      <RoomIndicator label="Room 1" status={room1} />
      <RoomIndicator label="Room 2" status={room2} />
    </div>
  )
}

export default RoomIndicators
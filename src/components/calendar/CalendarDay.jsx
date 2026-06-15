import { SECTIONS } from '../../config/sections';

const BookingDots = ({ bookings }) => {
  if (bookings.length === 0) return null;

  const colors = [];
  bookings.forEach(b => {
    const sections = b.sections;
    sections.forEach(sId => {
      const color = SECTIONS[sId]?.color;
      if (color && !colors.includes(color)) colors.push(color);
    });
  });

  return (
    <div className='flex items-center justify-center gap-0.5 mt-0.5 flex-wrap'>
      {colors.slice(0, 3).map((color, i) => (
        <span key={i} className='w-1.5 h-1.5 rounded-full shrink-0' style={{ backgroundColor: color }} />
      ))}
    </div>
  );
};

const ClosureDots = ({ closures }) => {
  if (closures.length === 0) return null;
  
  return (
    <div className='flex items-center justify-center gap-0.5 mt-0.5'>
      {closures.slice(0, 3).map((_, i) => (
        <span key={i} className='w-1.5 h-1.5 rounded-sm shrink-0 bg-closed oapcity-60' />
      ))}
    </div>
  );
};

const CalendarDay = ({ cell, onClick }) => {
  const hasActivity = cell.bookings.length > 0 || cell.closures.length > 0;
  const isClickable = cell.isCurrentMonth && hasActivity;

  return (
    <div
      onClick={() => isClickable && onClick(cell)}
      className={`
        min-h-18 p-1.5 border-b border-r border-line
        flex flex-col items-center transition-colors duration-150
        ${!cell.isCurrentMonth
          ? 'bg-bg-secondary'
          : hasActivity
            ? 'hover:bg-primary-light cursor-pointer'
            : 'hover:bg-bg-hover'
        }
      `}
    >
      <span
        className={`
          text-sm font-medium w-7 h-7 rounded-full
          flex items-center justify-center shrink-0 transition-colors
          ${cell.isToday
            ? 'bg-primary text-white font-bold'
            : !cell.isCurrentMonth
              ? 'text-ink-faint'
              : cell.isWeekend
                ? 'text-ink-muted'
                : 'text-ink'
          }
        `}
      >
        {cell.day}
      </span>

      <BookingDots bookings={cell.bookings} />
      <ClosureDots closures={cell.closures} />

      {cell.bookings.length > 1 && (
        <span className='text-[9px] text-ink-faint mt-0.5'>
          {cell.bookings.length} bookings
        </span>
      )}
    </div>
  )
}

export default CalendarDay;
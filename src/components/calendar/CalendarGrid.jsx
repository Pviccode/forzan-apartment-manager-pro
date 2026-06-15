import CalendarDay from "./CalendarDay";

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CalendarGrid = ({ grid, onDayClick }) => {
  return (
    <div className='border border-line rounded-lg overflow-hidden'>
      <div className='grid grid-cols-7 bg-bg-secondary border-b border-line'>
        {WEEKDAYS.map(day => (
          <p key={day} className='py-2 text-center text-xs font-semibold text-ink-muted uppercase tracking-wide'>
            {day}
          </p>
        ))}
      </div>

      <div className="grid grid-cols-7 bg-bg-card">
        {grid.map((cell, i) => (
          <CalendarDay key={i} cell={cell} onClick={onDayClick} />
        ))}
      </div>

      <div className="flex items-center gap-6 px-4 py-3 border-t border-line bg-bg-secondary flex-wrap">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="w-2 h-2 rounded-full bg-two-bed" />Two-Bed Unit
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="w-2 h-2 rounded-full bg-big-studio" />Big Studio
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="w-2 h-2 rounded-full bg-big-studio" />Small Studio
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="w-2 h-2 rounded-sm bg-closed opacity-60" />Closed
        </div>
        <p className="flex items-center gap-2 text-xs text-ink-faint ml-auto">
          Click any marked day to see details
        </p>
      </div>
    </div>
  )
}

export default CalendarGrid;
const OccupancyBar = ({ rate, color }) => {
  const rateColor = rate >= 70
    ? 'var(--color-success)'
    : rate >= 40
      ? 'var(--color-warning)'
      : 'var(--color-danger)'

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-bg-secondary rounded-full overflow-hidden">
        <div 
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${rate}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-xs font-medium w-8 text-right" style={{ color: rateColor }}>
        {rate}%
      </span>
    </div>
  );
};

const OccupancyGrid = ({ data }) => {
  const hasData = data.some(s => s.totalNightsBooked > 0);

  if (!hasData) {
    return (
      <p className='text-center py-8 text-ink-faint text-sm'>
        No occupancy data for this year yet.
      </p>
    );
  }

  return (
    <div className='flex flex-col gap-6'>
      {data.map(section => (
        <div key={section.sectionId}>
          <div className='flex items-center justify-between mb-3'>
            <div className='flex items-center gap-2'>
              <span className='w-3 h-3 rounded-full shrink-0' style={{ backgroundColor: section.color }} />
              <span className='text-sm font-semibold text-ink'>{section.label}</span>
            </div>
            <div className='flex items-center gap-3'>
              <span className='text-xs text-ink-muted'>
                {section.totalNightsBooked} of {section.totalAvailableNights} nights booked 
              </span>
              <span 
                className={`text-sm font-bold
                  ${section.yearlyOccupancyRate >= 70 ? 'text-success'
                    : section.yearlyOccupancyRate >= 40 ? 'text-warning'
                    : 'text-danger'
                  }
                `}
              >
                {section.yearlyOccupancyRate}% yearly
              </span>
            </div>
          </div>

          <OccupancyBar rate={section.yearlyOccupancyRate} color={section.color} />

          {section.monthlyOccupancy.some(m => m.nightsBooked > 0) && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2">
              {section.monthlyOccupancy
                .filter(m => m.nightsBooked > 0)
                .map(m => (
                  <div key={m.month} className="flex items-center gap-2">
                    <span className="text-xs text-ink-muted w-8 shrink-0">{m.label}</span>
                    <div className="flex-1 h-1.5 bg-bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full rounded-full"
                        style={{ width: `${m.occupancyRate}%`, backgroundColor: section.color, opacity: 0.8 }}
                      />
                    </div>
                    <span className="text-[10px] text-ink-faint w-7 text-right">{m.occupancyRate}%</span>
                  </div>
                ))
              }
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default OccupancyGrid;
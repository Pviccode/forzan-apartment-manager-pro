const SectionCard = ({ title, headerRight, children, className = '' }) => {
  return (
    <div className={`bg-bg-card border border-line rounded-lg shadow-sm p-4 ${className}`}>
      {(title || headerRight) && (
        <div className="flex items-center justify-between mb-4">
          {title && (
            <h3 className="font-heading text-lg font-semibold text-ink">{title}</h3>
          )}
          {headerRight && <div>{headerRight}</div>}
        </div>
      )}
      {children}
    </div>
  )
}

export default SectionCard;
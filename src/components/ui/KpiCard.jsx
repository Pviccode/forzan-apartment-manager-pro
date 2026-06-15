const KpiCard = ({
  label,
  value,
  sub,
  icon: Icon,
  variant = 'default'
}) => {
  const valueColor = {
    primary: 'text-primary',
    alert: 'text-danger',
    default: 'text-ink'
  }[variant] || 'text-ink'

  const cardStyle = variant === 'primary'
    ? 'border-primary-border bg-gradient-to-br from-bg-card to-primary-light'
    : 'border-line bg-bg-card'
  
  return (
    <div 
      className={`
        rounded-lg border p-4 shadow-sm hover:shadow-md
        hover:-translate-y-px transition-all duration-200
        ${cardStyle}
      `}
    >
      <div className="flex items-start justify-between mb-1">
        <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
          {label}
        </span>
        {Icon && (
          <Icon
            size={18}
            className={variant === 'primary' ? 'text-primary opacity-60' : 'text-ink-faint'}
          />
        )}
      </div>
      <div className={`font-heading text-3xl font-bold tracking-tight leading-none mb-1 ${valueColor}`}>
        {value}
      </div>
      {sub && <div className="text-xs text-ink-faint">{sub}</div>}
    </div>
  )
}

export default KpiCard;
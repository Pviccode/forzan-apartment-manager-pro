const variants = {
  success: 'bg-success-light text-success',
  warning: 'bg-warning-light text-warning',
  danger: 'bg-danger-light text-danger',
  primary: 'bg-primary-light text-primary',
  gold: 'bg-gold-light text-gold',
  muted: 'bg-bg-secondary text-ink-muted',
  closed: 'bg-closed-light text-closed',
};

const Badge = ({ children, variant = 'primary', className = '' }) => {
  return (
    <span 
      className={`
        inline-flex items-center gap-1 px-2 py-0.5 rounded
        text-xs font-semibold
        ${variants[variant]}
        ${className}
      `}
    >
      {children}
    </span>
  )
}

export default Badge;
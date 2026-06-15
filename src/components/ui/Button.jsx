const variants = {
  primary: 'bg-primary text-white hover:bg-primary-hover font-semibold shadow-sm hover:-translate-y-px',
  ghost: 'bg-transparent border border-line text-ink-muted hover:border-primary hover:text-primary hover:bg-primary-light',
  danger: 'bg-danger-light text-danger hover:border hover:border-danger-border',
  warning: 'bg-warning-light text-warning hover:border hover:border-warning-border',
};

const sizes = {
  xs: 'px-2.5 py-1 text-xs min-h-[26px]',
  sm: 'px-3 py-1.5 text-xs min-h-[32px]',
  md: 'px-4 py-2.5 text-sm min-h-[40px]',
}


const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  onClick,
  ...props
}) => {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`
        inline-flex items-center justify-center gap-1.5 rounded transition-all
        duration-200 font-body disabled:opacity-40 disabled:cursor-not-allowed
        disabled:transform-none
        ${variants[variant]}
        ${sizes[size]}
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  )
}

export default Button;
import React from 'react'

const Input = ({ label, error, className = '', ...props }) => {
  return (
    <div className='flex flex-col gap-1'>
      {label && (
        <label className='text-xs font-semibold text-ink-muted uppercase tracking-wide'>
          {label}
        </label>
      )}
      <input 
        className={`
          w-full bg-bg-card border border-line rounded px-3 py-2.5
          text-sm text-ink placeholder:text-ink-faint
          focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-light
          transition-all duration-200
          ${error ? 'border-danger' : ''}
          ${className}
        `}
        {...props}
      />
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  )
}

export default Input;
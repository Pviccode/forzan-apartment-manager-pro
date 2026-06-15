import { BOOKING_TYPE_LIST } from "../../config/bookingTypes";
import { SECTIONS } from '../../config/sections';
import { Info } from "lucide-react";

const TypeSelector = ({ value, onChange, error }) => {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
        Booking Type *
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {BOOKING_TYPE_LIST.map(type => {
          const isSelected = value === type.key;

          return (
            <label
              key={type.key}
              className={`
                flex items-start gap-3 p-3 rounded-md border cursor-pointer
                transition-all duration-150 select-none
                ${isSelected
                  ? 'border-primary bg-primary-light'
                  : 'border-line bg-bg-card hover:border-line-strong hover:bg-bg-hover'
                }
              `}
            >
              <input 
                type="radio"
                name="booking_type"
                value={type.key}
                checked={isSelected}
                onChange={() => onChange(type.key)}
                className="mt-0.5 accent-primary shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  {type.sections.map(sectionId => (
                    <span
                      key={sectionId}
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: SECTIONS[sectionId]?.color }}
                    />
                  ))}
                  <span className={`text-xs font-bold ${isSelected ? 'text-primary' : 'text-ink-muted'}`}>
                    {type.shortLabel}
                  </span>
                </div>
                <p className={`text-sm font-medium leading-tight ${isSelected ? 'text-primary' : 'text-ink'}`}>
                  {type.label}
                </p>
                <p className="text-xs text-ink-muted mt-0.5 leading-snug">
                  {type.description}
                </p>
                {type.isPartial && (
                  <p className="flex items-center gap-1 mt-1.5 text-xs text-warning">
                    <Info size={11} />
                    Second room will be closed for this booking
                  </p>
                )}
              </div>
            </label>
          );
        })}
      </div>

      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  )
}

export default TypeSelector;
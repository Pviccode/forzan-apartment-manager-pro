import { getBookingType } from "../../config/bookingTypes";
import { SECTIONS } from "../../config/sections";

const badgeStyles = {
  'two-bed': 'bg-two-bed-light text-two-bed border border-two-bed-border',
  'big-studio': 'bg-big-studio-light text-big-studio border border-big-studio-border',
  'small-studio': 'bg-small-studio-light text-small-studio border border-small-studio-border',
  'combined': 'bg-primary-light text-primary border border-primary-border',
  'full': 'bg-gold-light text-gold-text border border-gold-border',
}

const TypeBadge = ({ typeKey, size = 'normal' }) => {
  const bookingType = getBookingType(typeKey);
  if (!bookingType) return null;

  const style = badgeStyles[bookingType.badgeStyle] || badgeStyles['combined'];
  const isSmall = size === 'sm';

  return (
    <span 
      className={`
        inline-flex items-center gap-1 font-bold rounded
        ${isSmall ? 'text-[10px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'}
        ${style}
      `}
    >
      {bookingType.shortLabel}
    </span>
  )
}

export default TypeBadge;
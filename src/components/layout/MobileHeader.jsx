import { Menu } from "lucide-react";
import { useLocation } from "react-router-dom";

const PAGE_TITLES = {
  '/': 'Dashboard',
  '/bookings': 'Bookings',
  '/calendar': 'Calendar',
  '/analytics': 'Analytics',
  '/payments': 'Payments',
  '/settings': 'Settings',
};

const MobileHeader = ({ onMenuClick }) => {
  const { pathname } = useLocation();
  const title = PAGE_TITLES[pathname] || 'Forzan';

  return (
    <header 
      className="flex items-center justify-between px-4 h-14 bg-primary
      sticky top-0 z-40 shadow-sm lg:hidden"
    >
      <button
        onClick={onMenuClick}
        className="flex items-center justify-center p-1.5 text-white/80
        hover:text-white transition-colors"
        aria-label="Open menu"
      >
        <Menu size={22} />
      </button>
      <span className="font-heading text-lg text-gold">{title}</span>
      <div className="w-9" />
    </header>
  )
}

export default MobileHeader;
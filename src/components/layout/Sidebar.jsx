import { NavLink } from "react-router-dom";
import { 
  LayoutDashboard, CalendarCheck, CalendarDays,
  BarChart2, Banknote, Settings, LogOut,
 } from "lucide-react";
import { assets } from "../../assets/assets";

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, },
  { to: '/bookings', label: 'Bookings', icon: CalendarCheck, },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays, },
  { to: '/analytics', label: 'Analytics', icon: BarChart2, },
  { to: '/payments', label: 'Payments', icon: Banknote, },
  { to: '/settings', label: 'Settings', icon: Settings, },
];

const Sidebar = ({ onLogout, isOpen, onClose }) => {
  return (
    <>
      {/* Overlay (mobile) */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-199 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={
        `fixed top-0 left-0 h-screen w-60 z-200 bg-primary
        flex flex-col transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0
        lg:sticky lg:top-0 shadow-lg lg:shadow-none
        `}
      >
        {/* Company brand */}
        <div className="flex items-center gap-2 px-6 py-5 border-b  border-white/10">
          <img
            src={assets.logo}
            alt="Forzan Logo"
            className="w-8 h-8 object-contain brightness-0 invert"
            onError={e => { e.target.style.display = 'none' }}
          />
          <span className="font-heading text-xl font-bold text-white tracking-tight">
            Forzan
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 flex flex-col py-2 gap-0.5">
          {NAV_ITEMS.map(({ to, label, icon:Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              end={to === '/'}
              className={({ isActive }) => `
                flex items-center gap-3 px-6 py-2.5 text-sm border-l-[3px]
                transition-all duration-200
                ${isActive
                  ? 'bg-gold/15 text-gold border-gold font-medium'
                  : 'text-white/60 border-transparent hover:bg-white/8 hover:text-white/90'
                }
              `}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div className="px-6 py-5 border-t border-white/10">
          <button
            onClick={onLogout}
            className="flex items-center gap-2 text-sm text-white/40 hover:text-red-400 transition-colors duration-200"
          >
            <LogOut size={16} />
            Log out
          </button>
        </div>
        
      </aside>
    </>
  )
}

export default Sidebar;
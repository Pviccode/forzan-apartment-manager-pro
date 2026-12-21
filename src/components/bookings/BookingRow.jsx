import { useState, useRef, useEffect } from "react";
import { formatDate } from "../../utils/dates";
import TypeBadge from '../ui/TypeBadge';
import PaymentBadge from "../ui/PaymentBadge";
import { formatCurrency } from "../../utils/currency";
import { formatNigerianPhone } from "../../utils/phone";
import { getOutstandingBalance, getPaymentStatus } from "../../utils/bookingHelpers";
import { EllipsisVertical } from "lucide-react";

const BookingRow = ({ booking, onRowClick, onEdit, onPay, onDelete }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const status = getPaymentStatus(booking);
  const balance = getOutstandingBalance(booking);

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e) => {
      if (!dropdownRef.current?.contains(e.target)) setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  return (
    <tr
      className="border-b border-line hover:bg-bg-hover cursor-pointer transition-colors"
      onClick={() => onRowClick(booking)}
    >
      {/* Guest */}
      <td className="px-4 py-3">
        <p className="text-sm font-medium text-ink">{booking.guestName}</p>
        {booking.guestPhone && (
          <p className="text-xs text-ink-muted">{formatNigerianPhone(booking.guestPhone)}</p>
        )}
      </td>

      {/* Booking type */}
      <td className="px-4 py-3">
        <TypeBadge typeKey={booking.typeKey} size="sm" />
      </td>

      {/* Check-in */}
      <td className="px-4 py-3 text-sm text-ink">{formatDate(booking.checkIn)}</td>
    
      {/* Check-out */}
      <td className="px-4 py-3 text-sm text-ink">{formatDate(booking.checkOut)}</td>

      {/* Nights */}
      <td className="px-4 py-3 text-sm text-ink text-center">{booking.nights}</td>

      {/* Amount */}
      <td className="px-4 py-3">
        <p className="text-sm font-medium text-ink">{formatCurrency(booking.totalAmount)}</p>
        {balance > 0 && (
          <p className="text-xs text-danger">Bal: {formatCurrency(balance)}</p>
        )}
      </td>

      {/* Payment status */}
      <td className="px-4 py-3">
        <PaymentBadge status={status} />
      </td>

      {/* Actions */}
      <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(prev => !prev)}
            className="p-1.5 rounded text-ink-faint hover:bg-bg-hover hover:text-ink transition-colors"
          >
            <EllipsisVertical size={16} />
          </button>

          {dropdownOpen && (
            <div
              className="absolute right-0 top-8 z-20 bg-bg-card
              border border-line rounded-lg shadow-lg py-1 min-w-40"
            >
              <button
                onClick={() => {
                  onEdit(booking);
                  setDropdownOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-sm text-ink 
                hover:bg-bg-hover transition-colors"
              >
                Edit
              </button>
              <button
                onClick={() => {
                  onPay(booking);
                  setDropdownOpen(false);
                }}
                disabled={status === 'paid'}
                className="w-full text-left px-3 py-2 text-sm text-ink hover:bg-bg-hover 
                transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Record payment
              </button>
              <div className="h-px bg-line mx-2 my-1" />
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  onDelete(booking);  // opens the delete confirmation; nothing is deleted yet
                }}
                className="w-full text-left px-3 py-2 text-sm text-danger 
                hover:bg-danger-light transition-colors"
              >
                Delete
              </button>
            </div>
          )}
        </div>
      </td>
    </tr>
  )
}

export default BookingRow;
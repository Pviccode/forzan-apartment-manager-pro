// This file creates a reusable modal component
import { useEffect } from "react";
import { X } from "lucide-react";

const Modal = ({ title, children, onClose, wide = false, }) => {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';  // disables background scrolling when the modal is open
    
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center
      p-0 sm:p-4 bg-ink/50 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}  // close modal for outside clicks
    >
      <div
        className={`
          bg-bg-card border border-line shadow-lg w-full
          flex flex-col max-h-[92vh] overflow-y-auto rounded-t-xl sm:rounded-xl
          ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}
        `}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4
          border-b border-line sticky top-0 bg-bg-card z-10"
        >
          <h3 className="font-heading text-xl font-semibold text-ink">{title}</h3>
          <button
            onClick={onClose}
            className="flex items-center justify-center w-8 h-8 rounded
            text-ink-muted hover:bg-danger-light hover:text-danger
            transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  )
}

export default Modal;
// This file contains a reusable global toast notification system that shows success/error/info pop-ups
// It is used to show temporary messages on your screen especially when you perform actions like making a booking
import { createContext, useReducer, useCallback } from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle, AlertCircle, Info } from "lucide-react";

export const ToastContext = createContext(null);

// This reducer function adds or removes a toast notification from the toasts array
// Note: Each toast is an object has a unique id value
const toastReducer = (state, action) => {
  switch (action.type) {
    case 'ADD': return [...state, action.toast ]
    case 'REMOVE': return state.filter(t => t.id !== action.id)
    default: return state
  }
};

const ICONS = {
  success: CheckCircle,
  error: AlertCircle,
  Info: Info,
};

const STYLES = {
  success: 'border-success-border bg-success-light text-success',
  error: 'border-danger-border bg-danger-light text-danger',
  info: 'border-primary-border bg-primary-light text-primary',
};

// Represent a toast
const ToastItem = ({ toast, onRemove }) => {
  const Icon = ICONS[toast.type] || Info;

  return (
    <div
      className={`
        flex items-start gap-3 px-4 py-3 rounded-lg border shadow-md
        min-w-70 max-w-sm w-full slide-in-from-right-4 transition-all duration-300
        ${STYLES[toast.type] || STYLES.info}
      `}
    >
      <Icon size={18} className="shrink-0 mt-0.5" />
      <span className="text-sm font-medium flex-1 leading-snug">{toast.message}</span>
      <button
        onClick={() => onRemove(toast.id)}
        className="shrink-0 opacity-60 hover:opacity-100 transition-opacity"
      >
        <X size={15} />
      </button>
    </div>
  );
};

const ToastProvider = ({ children }) => {
  const [toasts, dispatch] = useReducer(toastReducer, []);

  // Removes a toast
  const remove = useCallback((id) => {
    dispatch({ type: 'REMOVE', id });
  }, []);

  // Creates a new toast
  const add = useCallback((message, type = 'info', duration = 4000) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;  // generate unique toast id
    dispatch({ type: 'ADD', toast: {id, message, type } });
    if (duration > 0) setTimeout(() => dispatch({ type: 'REMOVE', id }), duration);  // auto-remove the toast after 4 seconds
  }, []);

  // This creates a very nice API and makes your code much cleaner
  // Instead of calling add('Saved', 'success'), you can simply write toast.success('Saved')
  const toast = {
    success: function(msg, duration) {
      add(msg, 'success', duration);
    },
    error: function(msg, duration) {
      add(msg, 'error', duration);
    },
    info: function(msg, duration) {
      add(msg, 'info', duration);
    }
  };

  // This renders the toast as direct child of document.body, so that it floats above everything
  const toastStack = toasts.length > 0 ? createPortal(
    <div className="fixed bottom-6 right-6 z-9999 flex flex-col gap-2 items-end">
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} onRemove={remove} />
      ))}
    </div>,
    document.body
  ) : null;

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {toastStack}
    </ToastContext.Provider>
  );
};

export default ToastProvider; 
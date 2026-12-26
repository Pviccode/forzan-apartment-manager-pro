// This file is the global data manager for your entire app - It handles data for bookings, closures and settings
import { createContext, useReducer, useEffect, useCallback } from "react";
import { useAuth } from "../hooks/useAuth";
import {
    getAllBookings, createBooking, updateBooking,
    deleteBooking, addPaymentToBooking, extendBooking
} from "../services/bookingService";
import { getAllClosures, addClosure, removeClosure } from "../services/closureService";
import { getSettings, saveRates } from "../services/settingsService";

export const AppContext = createContext(null);

// ---- Initial state ----
const initialState = {
    bookings: [],
    closures: [],
    settings: { rates: {} },
    // Tracks the settings load separately, so a failed load is never mistaken for loaded (empty or zero) rates:
    // 'loading' until the saved settings arrive, 'loaded' once they have, 'error' if the load failed
    settingsStatus: 'loading',
    settingsError: null,
    loading: true,
    error: null,
};

// ---- Reducer function ----
const appReducer = (state, action) => {
    switch (action.type) {
        case 'INIT':  // runs when app data finishes loading
            return {
                ...state,
                bookings: action.bookings,
                closures: action.closures,
                // A failed settings load keeps the empty placeholder and is reported through settingsStatus
                settings: action.settingsError ? initialState.settings : action.settings,
                settingsStatus: action.settingsError ? 'error' : 'loaded',
                settingsError: action.settingsError || null,
                loading: false,
                error: null,
            }
        case 'SET_LOADING':
            return {  // updates loading state
                ...state,
                loading: action.loading
            }
        case 'SET_ERROR':
            return {  // stores app error
                ...state,
                error: action.error,
                loading: false,
                // If the settings did not load either, report that too so Settings never waits forever
                settingsStatus: state.settingsStatus === 'loaded' ? 'loaded' : 'error',
                settingsError: state.settingsStatus === 'loaded' ? null : (state.settingsError || action.error),
            }
        case 'SETTINGS_LOADING':
            return {  // a settings retry has started
                ...state,
                settingsStatus: 'loading',
                settingsError: null,
            }
        case 'SETTINGS_LOADED':
            return {
                ...state,
                settings: action.settings,
                settingsStatus: 'loaded',
                settingsError: null,
            }
        case 'SETTINGS_ERROR':
            return {
                ...state,
                settingsStatus: 'error',
                settingsError: action.error,
            }
        case 'ADD_BOOKING':
            return {  // prepends (add to the beginning) new booking to the bookings array
                ...state,
                bookings: [action.booking, ...state.bookings]
            }
        case 'UPDATE_BOOKING':
            return {  // finds the matching booking and replaces
                ...state,
                bookings: state.bookings.map(b =>
                    b.id === action.booking.id ? action.booking : b
                ),
            }
        case 'DELETE_BOOKING':
            return {  // removes booking by id
                ...state,
                bookings: state.bookings.filter(b => b.id !== action.id)
            }
        case 'UPDATE_BOOKING_PAYMENT':
            return {  // same logic as update booking because payment changes booking totals & state
                ...state,
                bookings: state.bookings.map(b =>
                    b.id === action.booking.id ? action.booking : b
                )
            }
        case 'ADD_CLOSURE':
            return {  // prepends new closure to the closures array
                ...state,
                closures: [action.closure, ...state.closures]
            }
        case 'REMOVE_CLOSURE':
            return {
                ...state,
                closures: state.closures.filter(c => c.id !== action.id)
            }
        case 'SAVE_RATES':
            return {  // updates settings.rates
                ...state,
                settings: {
                    ...state.settings,
                    rates: action.rates
                }
            }
        case 'RESET':
            return { ...initialState, loading: false }  // runs on app log out. Clears all app data (a very important security step)
        default:
            return state
    }
};

const AppProvider = ({ children }) => {
    const [state, dispatch] = useReducer(appReducer, initialState);
    const { isAuthenticated } = useAuth();

    // Runs whenever auth state changes. Load all data when user logs in, clear when they log out
    useEffect(() => {
        if (!isAuthenticated) {
            dispatch({ type: 'RESET' });
            return;
        }

        // loads all app data if user is authenticated
        const loadAll = async () => {
            dispatch({ type: 'SET_LOADING', loading: true });
            // A settings failure is captured on its own, so it neither fails the bookings/closures load
            // nor gets replaced by placeholder rates
            const settingsRequest = getSettings().then(
                (settings) => ({ settings, settingsError: null }),
                (err) => ({ settings: null, settingsError: err?.message || 'Failed to load settings.' })
            );
            try {
                // loads all data at once
                const [bookings, closures, settingsResult] = await Promise.all([
                    getAllBookings(),
                    getAllClosures(),
                    settingsRequest,
                ]);
                dispatch({ type: 'INIT', bookings, closures, ...settingsResult });
            } catch (err) {
                dispatch({ type: 'SET_ERROR', error: 'Failed to load data. Please refresh.' });
            }
        };

        loadAll();
    }, [isAuthenticated]);

    // ---- Booking actions ----
    // useCallback prevents function recreation on every render. This helps performance and memoized components
    // Note: returning result is very useful for UI actions like closing modals, showing validation errors, redirecting/naviagting etc.
    const addBooking = useCallback(async (data) => {
        const result = await createBooking(data);
        if (result.success) dispatch({ type: 'ADD_BOOKING', booking: result.booking });
        return result;  // This helps the component calling this function to know if the operation succeeded or not
    }, []);

    const editBooking = useCallback(async (id, data) => {
        const result = await updateBooking(id, data);
        if (result.success) dispatch({ type: 'UPDATE_BOOKING', booking: result.booking });
        return result;
    }, []);

    const removeBooking = useCallback(async (id) => {
        const result = await deleteBooking(id);
        if (result.success) dispatch({ type: 'DELETE_BOOKING', id });
        return result;
    }, []);

    const recordPayment = useCallback(async (bookingId, paymentData) => {
        const result = await addPaymentToBooking(bookingId, paymentData);
        if (result.success) dispatch({ type: 'UPDATE_BOOKING_PAYMENT', booking: result.booking });
        return result;
    }, []);

    // Named extendStay (not extendBooking) so it does not shadow the imported service it calls
    const extendStay = useCallback(async (bookingId, newCheckOut, extensionFee, paymentReceived) => {
        const result = await extendBooking(bookingId, newCheckOut, extensionFee, paymentReceived);
        if (result.success) dispatch({ type: 'UPDATE_BOOKING', booking: result.booking });
        return result;
    }, []);

    // ---- Closure actions ----
    const closeSection = useCallback(async (sectionId, fromDate, untilDate, reason) => {
        const result = await addClosure(sectionId, fromDate, untilDate, reason);
        if (result.success) dispatch({ type: 'ADD_CLOSURE', closure: result.closure });
        return result;
    }, []);

    const reopenSection = useCallback(async (closureId) => {
        const result = await removeClosure(closureId);
        if (result.success) dispatch({ type: 'REMOVE_CLOSURE', id: closureId });
        return result;
    }, []);

    // ---- Settings actions ----
    const updateRates = useCallback(async (rates) => {
        const result = await saveRates(rates);
        if (result.success) dispatch({ type: 'SAVE_RATES', rates });
        return result;
    }, []);

    // Retries loading the settings alone (used by Settings after a failed load)
    const reloadSettings = useCallback(async () => {
        dispatch({ type: 'SETTINGS_LOADING' });
        try {
            const settings = await getSettings();
            dispatch({ type: 'SETTINGS_LOADED', settings });
        } catch (err) {
            dispatch({ type: 'SETTINGS_ERROR', error: err?.message || 'Failed to load settings.' });
        }
    }, []);

    // Context object value
    const value = {
        bookings: state.bookings,
        closures: state.closures,
        settings: state.settings,
        settingsStatus: state.settingsStatus,
        settingsError: state.settingsError,
        loading: state.loading,
        error: state.error,
        addBooking,
        editBooking,
        removeBooking,
        recordPayment,
        extendStay,
        closeSection,
        reopenSection,
        updateRates,
        reloadSettings
    };

    return (
        <AppContext.Provider value={value}>
            {children}
        </AppContext.Provider>
    )
}

export default AppProvider;

// Note: The AppProvider component re-renders on every state update
// This is because useReducer works just like useState. Whenever you call dispatch(), React updates the state and re-renders the AppProvider component (this is normal and expected behaviour)
// So, when AppProvider re-renders, all the functions (addBooking, editBooking, etc.) are re-created if you don't use useCallback.
// This means a new object will be created for the context value and then every child component consuming useApp() receives a new value,
// thereby causing them to re-render (even if the actual data didn't change for them). This can cause performance problems and lead to unnecessary API requests.
// H6 regression tests: the Settings "Nightly Rates" form must load the saved rates on direct navigation,
// refresh and sidebar navigation; must never offer an empty editable form; and must never save invalid rates.
import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import App from '../App';
import AuthProvider, { AuthContext } from '../context/AuthContext';
import AppProvider, { AppContext } from '../context/AppContext';
import ToastProvider from '../context/ToastContext';
import SettingsPage from './SettingsPage';
import { getSession, onAuthStateChange } from '../services/authService';
import { getAllBookings } from '../services/bookingService';
import { getAllClosures } from '../services/closureService';
import { getSettings, saveRates } from '../services/settingsService';

// ---- Mocks: no Supabase client, network or database is ever used ----
vi.mock('../services/supabase', () => ({ supabase: {} }));
vi.mock('../services/authService', () => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(async () => ({ success: true })),
}));
vi.mock('../services/bookingService', async (importOriginal) => ({ ...(await importOriginal()), getAllBookings: vi.fn() }));
vi.mock('../services/closureService', async (importOriginal) => ({ ...(await importOriginal()), getAllClosures: vi.fn() }));
vi.mock('../services/settingsService', async (importOriginal) => ({
  ...(await importOriginal()),
  getSettings: vi.fn(),
  saveRates: vi.fn(),
}));
vi.mock('../utils/pdfGenerator', () => ({ generateMonthlyReport: vi.fn(), generateAnnualReport: vi.fn() }));

const SESSION = { user: { email: 'manager@example.test' } };
const SAVED = { 'one-bed': 15000, 'two-bed': 30000, 'big-studio': 20000, 'small-studio': 12000 };
const LABELS = ['1 Bed (Partial Unit)', '2 Bed (Full Unit)', 'Big Studio', 'Small Studio'];

// A promise the test resolves or rejects when it chooses, to control the order things arrive in
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

// The rate input under a label (AmountInput renders the label next to the input, not linked to it)
const rateInput = (label) => screen.getByText(label).parentElement.querySelector('input');
const queryRateForm = () => ({
  labels: LABELS.filter(l => screen.queryByText(l)),
  saveButton: screen.queryByRole('button', { name: /save rates/i }),
});
const expectNoRateForm = () => {
  expect(queryRateForm()).toEqual({ labels: [], saveButton: null });
};
const expectSavedRatesShown = () => {
  expect(rateInput('1 Bed (Partial Unit)')).toHaveProperty('value', '15,000');
  expect(rateInput('2 Bed (Full Unit)')).toHaveProperty('value', '30,000');
  expect(rateInput('Big Studio')).toHaveProperty('value', '20,000');
  expect(rateInput('Small Studio')).toHaveProperty('value', '12,000');
};

// The whole app as main.jsx builds it, opened at `path` (a fresh mount = direct navigation or browser refresh)
const renderApp = (path) => {
  window.history.pushState({}, '', path);
  return render(
    <StrictMode>
      <AuthProvider>
        <AppProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AppProvider>
      </AuthProvider>
    </StrictMode>
  );
};

// Opens /settings with everything resolving immediately, and waits for the saved rates
const renderLoadedSettings = async (rates = SAVED) => {
  getSession.mockResolvedValue(SESSION);
  getAllBookings.mockResolvedValue([]);
  getAllClosures.mockResolvedValue([]);
  getSettings.mockResolvedValue({ rates });
  renderApp('/settings');
  // Wait for the rate inputs themselves: the "Nightly Rates" heading also shows while the rates are loading
  await screen.findByText('Big Studio');
  return userEvent.setup();
};

const typeRate = async (user, label, text) => {
  const input = rateInput(label);
  await user.clear(input);
  if (text) await user.type(input, text);
};

const clickSave = (user) => user.click(screen.getByRole('button', { name: /save rates/i }));

beforeEach(() => {
  vi.clearAllMocks();
  onAuthStateChange.mockReturnValue({ unsubscribe: vi.fn() });
  saveRates.mockResolvedValue({ success: true });
});

describe('Settings rates: loading (whole app)', () => {
  it('direct navigation / refresh to /settings never shows empty editable fields, then shows the saved rates', async () => {
    const session = deferred();
    const settings = deferred();
    getSession.mockImplementation(() => session.promise);
    getAllBookings.mockResolvedValue([]);
    getAllClosures.mockResolvedValue([]);
    getSettings.mockImplementation(() => settings.promise);

    renderApp('/settings');
    expect(screen.getByText('Loading...')).toBeTruthy();   // auth not resolved yet
    expectNoRateForm();

    // The session arrives: this is the moment the old code copied empty rates into the form
    session.resolve(SESSION);
    await screen.findByText(/Loading settings\.\.\./);
    expectNoRateForm();

    // The saved rates arrive later
    settings.resolve({ rates: SAVED });
    await screen.findByDisplayValue('15,000');
    expectSavedRatesShown();
    expect(screen.getByRole('button', { name: /save rates/i })).toBeTruthy();
  });

  it('also works when the session comes from the auth listener before getSession resolves', async () => {
    getSession.mockImplementation(() => new Promise(() => {}));  // never resolves
    let notify;
    onAuthStateChange.mockImplementation((cb) => { notify = cb; return { unsubscribe: vi.fn() }; });
    getAllBookings.mockResolvedValue([]);
    getAllClosures.mockResolvedValue([]);
    const settings = deferred();
    getSettings.mockImplementation(() => settings.promise);

    renderApp('/settings');
    notify(SESSION);
    await screen.findByText(/Loading settings\.\.\./);
    expectNoRateForm();

    settings.resolve({ rates: SAVED });
    await screen.findByDisplayValue('15,000');
    expectSavedRatesShown();
  });

  it('normal sidebar navigation to Settings shows the saved rates', async () => {
    getSession.mockResolvedValue(SESSION);
    getAllBookings.mockResolvedValue([]);
    getAllClosures.mockResolvedValue([]);
    getSettings.mockResolvedValue({ rates: SAVED });
    const user = userEvent.setup();

    renderApp('/page-that-does-not-exist');   // a light in-app page with the sidebar
    const nav = await screen.findByRole('navigation');
    await screen.findAllByText(/not found|404/i);
    // Let the app data finish loading before navigating, so this is the normal in-app path (not the refresh path)
    await waitFor(() => expect(getSettings).toHaveBeenCalled());
    await act(async () => {});
    await user.click(within(nav).getByRole('link', { name: /settings/i }));

    await screen.findByDisplayValue('15,000');
    expectSavedRatesShown();
  });

  it('a failed settings load shows an error with Retry, no rate fields and no Save button', async () => {
    getSession.mockResolvedValue(SESSION);
    getAllBookings.mockResolvedValue([]);
    getAllClosures.mockResolvedValue([]);
    getSettings.mockRejectedValue(new Error('permission denied for table settings'));
    const user = userEvent.setup();

    renderApp('/settings');
    await screen.findByText(/saved rates could not be loaded/i);
    expect(screen.getByText('permission denied for table settings')).toBeTruthy();
    expectNoRateForm();
    expect(saveRates).not.toHaveBeenCalled();
    expect(screen.getByText('PDF Reports')).toBeTruthy();   // the rest of Settings still works

    // Retry fails again: still no form
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/saved rates could not be loaded/i);
    expectNoRateForm();

    // Retry succeeds: the saved rates appear
    getSettings.mockResolvedValue({ rates: SAVED });
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByDisplayValue('15,000');
    expectSavedRatesShown();
    expect(saveRates).not.toHaveBeenCalled();
  });

  it('a failed settings load does not stop bookings and closures from loading', async () => {
    getSession.mockResolvedValue(SESSION);
    getAllBookings.mockResolvedValue([]);
    getAllClosures.mockResolvedValue([]);
    getSettings.mockRejectedValue(new Error('boom'));

    renderApp('/settings');
    await screen.findByText(/saved rates could not be loaded/i);
    expect(getAllBookings).toHaveBeenCalled();
    expect(getAllClosures).toHaveBeenCalled();
    expect(screen.queryByText('Failed to load data. Please refresh.')).toBeNull();
  });
});

describe('Settings rates: saving (whole app)', () => {
  it('an empty field prevents saving and shows a clear message', async () => {
    const user = await renderLoadedSettings();
    await typeRate(user, 'Big Studio', '');
    await clickSave(user);

    expect(saveRates).not.toHaveBeenCalled();
    expect(screen.getByText('Rates not saved. Please enter a rate for Big Studio.')).toBeTruthy();
    expect(screen.getByText('Enter a nightly rate.')).toBeTruthy();
  });

  it('all fields empty (no rates saved yet) prevents saving', async () => {
    const user = await renderLoadedSettings({ 'one-bed': 0, 'two-bed': 0, 'big-studio': 0, 'small-studio': 0 });
    LABELS.forEach(l => expect(rateInput(l)).toHaveProperty('value', ''));
    await clickSave(user);

    expect(saveRates).not.toHaveBeenCalled();
    expect(screen.getAllByText('Enter a nightly rate.')).toHaveLength(4);
  });

  it('a zero rate prevents saving', async () => {
    const user = await renderLoadedSettings();
    await typeRate(user, '1 Bed (Partial Unit)', '0');
    await clickSave(user);

    expect(saveRates).not.toHaveBeenCalled();
    expect(screen.getByText('Rates not saved. Please use a whole-naira amount greater than ₦0 for 1 Bed (Partial Unit).')).toBeTruthy();
  });

  it('a negative rate cannot be typed, and a stored negative rate is not saved again', async () => {
    const user = await renderLoadedSettings({ ...SAVED, 'small-studio': -5000 });
    await clickSave(user);
    expect(saveRates).not.toHaveBeenCalled();
    expect(screen.getByText(/greater than ₦0 for Small Studio/)).toBeTruthy();

    await typeRate(user, 'Big Studio', '-7000');
    expect(rateInput('Big Studio').value).not.toContain('-');
  });

  it('non-whole-naira values are rejected: a stored fractional rate is not saved, typed decimals are dropped, bad pastes are refused', async () => {
    const user = await renderLoadedSettings({ ...SAVED, 'two-bed': 1500.5 });
    await clickSave(user);
    expect(saveRates).not.toHaveBeenCalled();
    expect(screen.getByText(/greater than ₦0 for 2 Bed \(Full Unit\)/)).toBeTruthy();

    // Typing a decimal point cannot produce a fraction (whole-naira input policy)
    await typeRate(user, 'Big Studio', '2000.75');
    expect(rateInput('Big Studio').value).not.toContain('.');

    // A non-whole-naira paste is refused and leaves the value unchanged
    await typeRate(user, 'Small Studio', '12000');
    rateInput('Small Studio').focus();
    await user.paste('1,500.50');
    expect(rateInput('Small Studio')).toHaveProperty('value', '12,000');
    expect(screen.getByText('Paste a whole-naira amount, e.g. ₦25,000')).toBeTruthy();
  });

  it('valid values are saved exactly as entered, once, and the form then shows them', async () => {
    const user = await renderLoadedSettings();
    await typeRate(user, '2 Bed (Full Unit)', '32500');
    await typeRate(user, 'Small Studio', '13000');
    await clickSave(user);

    expect(saveRates).toHaveBeenCalledTimes(1);
    expect(saveRates).toHaveBeenCalledWith({ 'one-bed': 15000, 'two-bed': 32500, 'big-studio': 20000, 'small-studio': 13000 });
    expect((await screen.findAllByText('Rates saved successfully.')).length).toBeGreaterThan(0);
    expect(rateInput('2 Bed (Full Unit)')).toHaveProperty('value', '32,500');
    expect(rateInput('Small Studio')).toHaveProperty('value', '13,000');
  });

  it('fixing an invalid field clears its error and then saves', async () => {
    const user = await renderLoadedSettings();
    await typeRate(user, 'Big Studio', '');
    await clickSave(user);
    expect(screen.getByText('Enter a nightly rate.')).toBeTruthy();

    await typeRate(user, 'Big Studio', '21000');
    expect(screen.queryByText('Enter a nightly rate.')).toBeNull();
    await clickSave(user);
    expect(saveRates).toHaveBeenCalledWith({ ...SAVED, 'big-studio': 21000 });
  });
});

// ---- Page with a context value the test controls, to change settings while the same page stays mounted ----
describe('Settings rates: data arriving while the page is open', () => {
  const appValue = (overrides) => ({
    bookings: [],
    settings: { rates: {} },
    settingsStatus: 'loaded',
    settingsError: null,
    loading: false,
    updateRates: vi.fn(async () => ({ success: true })),
    reloadSettings: vi.fn(),
    ...overrides,
  });
  const page = (value) => (
    <AuthContext.Provider value={{ user: SESSION.user, logout: vi.fn() }}>
      <AppContext.Provider value={value}>
        <ToastProvider>
          <SettingsPage />
        </ToastProvider>
      </AppContext.Provider>
    </AuthContext.Provider>
  );

  it('settings that are still loading show no form; when the saved rates arrive, all four fields show them', () => {
    const { rerender } = render(page(appValue({ settingsStatus: 'loading' })));
    expectNoRateForm();
    expect(screen.getByText('Loading rates...')).toBeTruthy();

    rerender(page(appValue({ settings: { rates: SAVED } })));
    expectSavedRatesShown();
  });

  it('empty rates followed by the saved rates (same page instance, before any edit) shows the saved rates', () => {
    const { rerender } = render(page(appValue({ settings: { rates: {} } })));
    LABELS.forEach(l => expect(rateInput(l)).toHaveProperty('value', ''));

    rerender(page(appValue({ settings: { rates: SAVED } })));
    expectSavedRatesShown();
  });

  it('rates arriving after the user begins editing do not overwrite the edits', async () => {
    const user = userEvent.setup();
    const first = appValue({ settings: { rates: SAVED } });
    const { rerender } = render(page(first));
    await typeRate(user, 'Big Studio', '25000');

    const later = appValue({ settings: { rates: { 'one-bed': 1, 'two-bed': 2, 'big-studio': 3, 'small-studio': 4 } } });
    rerender(page(later));

    // The edited field keeps the typed value, and the other fields keep what the user was looking at
    expect(rateInput('Big Studio')).toHaveProperty('value', '25,000');
    expect(rateInput('1 Bed (Partial Unit)')).toHaveProperty('value', '15,000');
    expect(rateInput('2 Bed (Full Unit)')).toHaveProperty('value', '30,000');
    expect(rateInput('Small Studio')).toHaveProperty('value', '12,000');

    await clickSave(user);
    expect(later.updateRates).toHaveBeenCalledWith({ ...SAVED, 'big-studio': 25000 });
  });

  it('a failed load never allows saving', () => {
    const value = appValue({ settingsStatus: 'error', settingsError: 'boom' });
    render(page(value));
    expectNoRateForm();
    expect(screen.getByRole('alert').textContent).toMatch(/could not be loaded/);
    expect(value.updateRates).not.toHaveBeenCalled();
  });
});

import { supabase } from "../services/supabase";
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useApp } from "../hooks/useApp";
import { useToast } from "../hooks/useToast";
import SectionCard from "../components/ui/SectionCard";
import AmountInput from "../components/ui/AmountInput";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import { generateMonthlyReport, generateAnnualReport } from "../utils/pdfGenerator";
import { RATE_FIELDS, ratesToFormValues, validateRates } from "../utils/rateValidation";

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const Feedback = ({ msg, type }) => {
  if (!msg) return null;
  return <p className={`text-xs mt-1 ${type === 'success' ? 'text-success' : 'text-danger'}`}>{msg}</p>
};

const SettingsPage = () => {
  const { settings, settingsStatus, settingsError, reloadSettings, updateRates, bookings, loading } = useApp();
  const { user, logout } = useAuth();
  const { toast } = useToast();

  // The rate fields show the saved rates until the user edits one. They are derived from settings on every
  // render (not copied once at mount), so rates that arrive after the page appears still fill the form.
  // The first edit takes a snapshot, and later settings updates then never overwrite the user's edits.
  const ratesReady = settingsStatus === 'loaded';
  const [editedRates, setEditedRates] = useState(null);
  const rates = editedRates ?? ratesToFormValues(settings.rates);
  const [rateErrors, setRateErrors] = useState({});

  const handleRateChange = (key, val) => {
    setEditedRates(prev => ({ ...(prev ?? ratesToFormValues(settings.rates)), [key]: val }));
    setRateErrors(prev => ({ ...prev, [key]: undefined }));
  };

  const [ratesFeedback, setRatesFeedback] = useState({ msg: '', type: '' });
  const [ratesSaving, setRatesSaving] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [pwFeedback, setPwFeedback] = useState({ msg: '', type: '' });
  const [pwSaving, setPwSaving] = useState(false);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const [reportMonth, setReportMonth] = useState(currentMonth);
  const [reportYear, setReportYear] = useState(currentYear);
  const [annualYear, setAnnualYear] = useState(currentYear);
  const [reportFeedback, setReportFeedback] = useState({ msg: '', type: '' });
  const [reportLoading, setReportLoading] = useState('');

  const BUSINESS_START_YEAR = 2024;
  const availableYears = [];
  for (let year = currentYear; year >= BUSINESS_START_YEAR; year--) {
    availableYears.push(year);
  }

  const handleSaveRates = async () => {
    // Never save unless the saved rates loaded successfully (the form is not shown otherwise either)
    if (!ratesReady || ratesSaving) return;

    setRatesFeedback({ msg: '', type: '' });

    // Every field must hold a whole-naira amount above ₦0. Empty values are rejected, never turned into 0.
    const validation = validateRates(rates);
    if (!validation.valid) {
      setRateErrors(validation.fieldErrors);
      setRatesFeedback({ msg: validation.message, type: 'error' });
      return;
    }
    setRateErrors({});

    setRatesSaving(true);
    const result = await updateRates(validation.rates);
    setRatesSaving(false);

    if (result?.success) {
      toast.success('Rates saved successfully.');
      setEditedRates(null);  // the form now follows the newly saved rates
    } else {
      toast.error('Failed to save rates.');
    }

    setRatesFeedback(result?.success
      ? { msg: 'Rates saved successfully.', type: 'success' }
      : { msg: result?.error || 'Failed to save.', type: 'error' }
    );
    setTimeout(() => setRatesFeedback({ msg: '', type: '' }), 4000);
  };

  const handleMonthlyReport = () => {
    setReportLoading('monthly');
    setReportFeedback({ msg: '', type: '' });
    try {
      generateMonthlyReport(reportYear, reportMonth, bookings);
      setReportFeedback({ msg: 'Monthly report downloaded.', type: 'success' });
    } catch (error) {
      setReportFeedback({ msg: 'Failed to generate report.', type: 'error' });
    } finally {
      setReportLoading('');
      setTimeout(() => setReportFeedback({ msg: '', type: '' }), 4000);
    }
  };

  const handleAnnualReport = () => {
    setReportLoading('annual');
    setReportFeedback({ msg: '', type: '' });
    try {
      generateAnnualReport(annualYear, bookings);
      setReportFeedback({ msg: 'Annual report downloaded.', type: 'success' });
    } catch (error) {
      setReportFeedback({ msg: 'Failed to generate report.', type: 'error' });
    } finally {
      setReportLoading('');
      setTimeout(() => setReportFeedback({ msg: '', type: '' }), 4000);
    }
  };

  const handleChangePassword = async () => {
    setPwFeedback({ msg: '', type: '' });
    if (!newPassword || newPassword.length < 6) {
      setPwFeedback({ msg: 'Password must be at least 6 characters long', type: 'error' });
      return;
    }
    setPwSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPwSaving(false);
    if (error) {
      setPwFeedback({
        msg: error.message,
        type: 'error',
      });
    } else {
      setNewPassword('');
      setPwFeedback({ 
        msg: 'Password updated successfully.', 
        type: 'success' 
      })
    }
    setTimeout(() => setPwFeedback({ msg: '', type: '' }), 4000);
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-100">
        <p className="text-ink-muted text-sm">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="mb-6">
        <h2 className="font-heading text-3xl font-semibold text-ink tracking-tight">Settings</h2>
        <p className="text-sm text-ink-muted mt-1">{user?.email}</p>
      </div>

      {/* Nightly rates */}
      <SectionCard title="Nightly Rates" className="mb-6">
        <p className="text-xs text-ink-muted mb-4 leading-relaxed">Set the base nightly rate for each section. Used to suggest booking amounts and calculate revenue attribution in analytics.</p>
        {settingsStatus === 'error' ? (
          // A failed load never shows an editable (empty) form, and saving is impossible until a retry succeeds
          <div role="alert">
            <p className="text-sm text-danger mb-1">The saved rates could not be loaded, so they cannot be edited right now.</p>
            {settingsError && <p className="text-xs text-ink-muted mb-3">{settingsError}</p>}
            <Button onClick={reloadSettings}>Retry</Button>
          </div>
        ) : !ratesReady ? (
          <p className="text-sm text-ink-muted">Loading rates...</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              {RATE_FIELDS.map(({ key, label }) => (
                <AmountInput
                  key={key}
                  label={label}
                  value={rates[key]}
                  onChange={val => handleRateChange(key, val)}
                  error={rateErrors[key]}
                />
              ))}
            </div>
            <Button
              onClick={handleSaveRates}
              disabled={ratesSaving}
            >
              {ratesSaving ? 'Saving...' : 'Save rates'}
            </Button>
            <Feedback {...ratesFeedback} />
          </>
        )}
      </SectionCard>

      {/* Reports */}
      <SectionCard title="PDF Reports" className="mb-6">
        <p className="text-xs text-ink-muted mb-5 leading-relaxed">Generate branded PDF reports for any month or year.</p>
        <div className="mb-5 pb-5 border-b border-line">
          <p className="text-sm font-medium text-ink mb-3">Monthly Report</p>
          <div className="flex flex-wrap gap-3 mb-3">
            <select
              value={reportMonth}
              onChange={e => setReportMonth(Number(e.target.value))}
              className="px-3 py-2 text-sm bg-bg-card border border-line rounded
              focus:outline-none focus:border-primary cursor-pointer"
            >
              {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </select>
            <select 
              value={reportYear}
              onChange={e => setReportYear(Number(e.target.value))}
              className="px-3 py-2 text-sm bg-bg-card border border-line rounded
              focus:outline-none focus:border-primary cursor-pointer"
            >
              {availableYears.map(yr => <option key={yr} value={yr}>{yr}</option>)}
            </select>
            <Button 
              onClick={handleMonthlyReport}
              disabled={reportLoading === 'monthly'}
              variant="ghost"
            >
              {reportLoading === 'monthly' ? 'Generating...' : 'Download PDF'}
            </Button>
          </div>
        </div>
        <div>
          <p className="text-sm font-medium text-ink mb-3">Annual Report</p>
          <div className="flex flex-wrap gap-3 mb-3">
            <select
              value={annualYear}
              onChange={e => setAnnualYear(Number(e.target.value))}
              className="px-3 py-2 text-sm bg-bg-card border border-line rounded
              focus:outline-none focus:border-primary cursor-pointer"
            >
              {availableYears.map(yr => <option key={yr} value={yr}>{yr}</option>)}
            </select>
            <Button
              onClick={handleAnnualReport}
              disabled={reportLoading === 'annual'}
              variant="ghost"
            >
              {reportLoading === 'annual' ? 'Generating...' : 'Download PDF'}
            </Button>
          </div>
        </div>
        <Feedback {...reportFeedback} />
      </SectionCard>

      {/* Account */}
      <SectionCard title="Account" className="mb-6">
        <div className="mb-4">
          <p className="text-xs text-ink-muted mb-1 uppercase tracking-wide font-semibold">Email</p>
          <p className="text-sm text-ink">{user?.email}</p>
        </div>
        <div className="flex flex-col gap-3">
          <Input 
            label="New password" 
            type="password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="Min 6 characters"
          />
          <div>
            <Button onClick={handleChangePassword} disabled={pwSaving} variant="ghost">
              {pwSaving ? 'Updating...' : 'Update password'}
            </Button>
          </div>
          <Feedback {...pwFeedback} />
        </div>
      </SectionCard>

      {/* Danger zone */}
      <SectionCard title="Account Actions">
        <p className="text-xs text-ink-muted mb-4">Logging out will end your current session. You will need to sign in again.</p>
        <Button variant="danger" onClick={logout}>Log out</Button>
      </SectionCard>
    </div>
  )
}

export default SettingsPage;
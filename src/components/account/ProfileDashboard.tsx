import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSession } from '../../context/SessionContext';
import { auth } from '../../services/firebase';
import {
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_PLAN_LIST,
  getFreeToolsList,
  getToolsForPlan,
} from '../../data/subscriptionPlans';
import { COUNTRY_CODES, normalizePhoneE164 } from '../../services/subscriptionService';
import { AdminPanel } from './AdminPanel';
import {
  User as UserIcon,
  Mail,
  Phone,
  Calendar,
  CheckCircle2,
  LogOut,
  AlertTriangle,
  Trash2,
  Save,
  ShieldCheck,
  History,
  CreditCard,
  XCircle,
  KeyRound,
  Loader2,
  ArrowLeft,
  Shield,
} from 'lucide-react';

interface ProfileDashboardProps {
  isModal?: boolean;
  onBackHome?: () => void;
  initialTab?: 'overview' | 'history' | 'settings' | 'admin';
}

export const ProfileDashboard: React.FC<ProfileDashboardProps> = ({
  isModal = false,
  onBackHome,
  initialTab = 'overview',
}) => {
  const {
    user,
    planHistory,
    updateUserName,
    saveRealNameAndPhone,
    startPlanSelection,
    cancelSubscription,
    logout,
    deleteAccount,
  } = useAuth();
  const { clearWorkspace } = useSession();

  const [tab, setTab] = useState<'overview' | 'history' | 'settings' | 'admin'>(initialTab);
  const [nameInput, setNameInput] = useState('');
  const [nameSaveSuccess, setNameSaveSuccess] = useState(false);
  const [isSavingName, setIsSavingName] = useState(false);

  // Phone update flow
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneCountry, setPhoneCountry] = useState('+91');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [phoneMsg, setPhoneMsg] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);
  const [isSavingPhone, setIsSavingPhone] = useState(false);

  // Cancel modal
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelMode, setCancelMode] = useState<'at_expiry' | 'immediate'>('at_expiry');
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Delete account
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setNameInput(user.realName || user.name || '');
    }
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto my-8 p-6 rounded-3xl bg-white border border-neutral-200 text-center space-y-4">
        <h2 className="text-xl font-bold text-neutral-900">Sign in to view your Profile &amp; Plan History</h2>
        <p className="text-sm text-neutral-600">
          Your Google account keeps your verified phone number, selected monthly plans, history, and usage statistics synced across every device.
        </p>
        {onBackHome && (
          <button
            type="button"
            onClick={onBackHome}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
          >
            Back to Home
          </button>
        )}
      </div>
    );
  }

  const realEmail = auth.currentUser?.email || user.email;
  const displayName = (user.realName || user.name || realEmail.split('@')[0]).trim();
  const activePlanObj = user.currentPlanId ? SUBSCRIPTION_PLANS[user.currentPlanId] : null;
  const includedTools =
    user.currentPlanStatus === 'active' && user.currentPlanId
      ? getToolsForPlan(user.currentPlanId)
      : getFreeToolsList();

  const fmtDate = (iso?: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
      : '—';

  const statusBadge = () => {
    if (user.currentPlanStatus === 'active' && user.cancellationMode === 'at_expiry') {
      return { text: 'Scheduled to End at Expiry', cls: 'bg-amber-50 border-amber-200 text-amber-800' };
    }
    if (user.currentPlanStatus === 'active') {
      return { text: 'Active', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' };
    }
    if (user.currentPlanStatus === 'expired') {
      return { text: 'Expired', cls: 'bg-red-50 border-red-200 text-red-700' };
    }
    if (user.currentPlanStatus === 'cancelled') {
      return { text: 'Cancelled', cls: 'bg-neutral-100 border-neutral-300 text-neutral-700' };
    }
    return { text: 'Permanent Free Access', cls: 'bg-blue-50 border-blue-200 text-blue-700' };
  };
  const badge = statusBadge();

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setIsSavingName(true);
    setNameSaveSuccess(false);
    try {
      const ok = await updateUserName(nameInput);
      if (ok) {
        setNameSaveSuccess(true);
        setTimeout(() => setNameSaveSuccess(false), 3000);
      }
    } finally {
      setIsSavingName(false);
    }
  };

  const handleSavePhoneNumber = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneMsg(null);
    const check = normalizePhoneE164(phoneCountry, phoneLocal);
    if (!check.valid) {
      setPhoneMsg({ type: 'error', text: check.error || 'Invalid phone number.' });
      return;
    }
    setIsSavingPhone(true);
    try {
      await saveRealNameAndPhone({
        realName: displayName,
        e164Phone: check.e164,
        isUpdate: true,
      });
      setEditingPhone(false);
      setPhoneLocal('');
      setPhoneMsg({ type: 'ok', text: 'Phone number updated.' });
    } catch (err: any) {
      setPhoneMsg({ type: 'error', text: err?.message || 'Failed to update phone number.' });
    } finally {
      setIsSavingPhone(false);
    }
  };

  const handleConfirmCancel = async () => {
    setIsCancelling(true);
    setCancelError(null);
    try {
      const res = await cancelSubscription(cancelMode, cancelReason);
      if (!res.success) {
        setCancelError(res.error || 'Unable to cancel plan.');
      } else {
        setShowCancelDialog(false);
        setCancelReason('');
      }
    } finally {
      setIsCancelling(false);
    }
  };

  const isDeleteConfirmed = deleteConfirmText.trim().toLowerCase() === displayName.toLowerCase();
  const handleDeleteAccount = async () => {
    if (!isDeleteConfirmed) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      clearWorkspace();
      const res = await deleteAccount(deleteConfirmText);
      if (!res.success) {
        setDeleteError(res.error || 'Could not delete account.');
        setIsDeleting(false);
      }
    } catch (err: any) {
      setDeleteError(err?.message || 'Error deleting account.');
      setIsDeleting(false);
    }
  };

  return (
    <div className={`${isModal ? '' : 'max-w-5xl mx-auto py-4 sm:py-8 px-3 sm:px-6'} space-y-6`}>
      {onBackHome && !isModal && (
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>
      )}

      {/* Profile Header Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-neutral-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border-2 border-white ring-2 ring-blue-200"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-lg">
                {displayName[0]?.toUpperCase() || 'Z'}
              </div>
            )}
            <div className="space-y-0.5 min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-neutral-900 font-display truncate">
                {displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600">
                <span className="inline-flex items-center gap-1 font-mono">
                  <Mail className="w-3.5 h-3.5 text-neutral-400" />
                  <span>{realEmail}</span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{user.phoneNumber || 'Not provided'}</span>
                  {user.phoneVerified && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-sans font-bold">
                      Verified
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>

          <span className={`px-3 py-1 rounded-full border text-xs font-bold shrink-0 self-start sm:self-center ${badge.cls}`}>
            {activePlanObj ? `${activePlanObj.name} · ${badge.text}` : badge.text}
          </span>
        </div>

        {/* Account Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-neutral-100 text-xs">
          <div>
            <span className="text-neutral-500 block">Member Since</span>
            <strong className="text-neutral-900">{fmtDate(user.createdAt)}</strong>
          </div>
          <div>
            <span className="text-neutral-500 block">Last Sign In</span>
            <strong className="text-neutral-900">{fmtDate(user.lastLoginAt || user.updatedAt)}</strong>
          </div>
          <div>
            <span className="text-neutral-500 block">Account Months</span>
            <strong className="text-neutral-900">Month {user.totalAccountMonths || 0}</strong>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-neutral-100" role="tablist">
          {[
            { id: 'overview' as const, label: 'Current Plan', icon: CreditCard },
            { id: 'history' as const, label: `Plan History (${planHistory.length})`, icon: History },
            { id: 'settings' as const, label: 'Profile & Settings', icon: UserIcon },
            ...(user.isAdmin ? [{ id: 'admin' as const, label: 'Admin', icon: Shield }] : []),
          ].map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  tab === t.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: CURRENT PLAN & SWITCH / CANCEL */}
      {tab === 'overview' && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-neutral-200 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-neutral-900">
                  {activePlanObj ? activePlanObj.name : 'Free Plan (10 Permanent Tools)'}
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}>
                  {badge.text}
                </span>
              </div>
              <div className="text-sm font-mono font-bold text-blue-700">
                {activePlanObj ? `₹${activePlanObj.monthlyPriceInr} / month` : '₹0 / forever'}
              </div>
            </div>

            {user.currentPlanStatus === 'active' && (
              <button
                type="button"
                onClick={() => setShowCancelDialog(true)}
                className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Cancel Subscription</span>
              </button>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-blue-950">
            This is a no-payment plan selection. No subscription fee has been collected (Payment collected: <strong>₹0</strong>).
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <span className="text-neutral-500 block">Plan Month</span>
              <strong className="text-neutral-900">Month {user.currentPlanMonthNumber || 0}</strong>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <span className="text-neutral-500 block">Activated</span>
              <strong className="text-neutral-900">{fmtDate(user.currentPlanStartedAt)}</strong>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <span className="text-neutral-500 block">Expires</span>
              <strong className="text-neutral-900">{fmtDate(user.currentPlanExpiresAt)}</strong>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <span className="text-neutral-500 block">Payment Collected</span>
              <strong className="text-emerald-700">₹0</strong>
            </div>
          </div>

          {/* Switch or Select Plan Buttons */}
          <div className="space-y-2.5 pt-2 border-t border-neutral-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Switch or Select Access Plan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {SUBSCRIPTION_PLAN_LIST.map(p => {
                const isSame = user.currentPlanStatus === 'active' && user.currentPlanId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isSame}
                    onClick={() => startPlanSelection(p.id)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer disabled:opacity-60 disabled:cursor-default ${
                      isSame
                        ? 'border-emerald-300 bg-emerald-50/70'
                        : 'border-neutral-200 hover:border-blue-500 bg-white'
                    }`}
                  >
                    <div className="font-bold text-xs text-neutral-900">{p.name}</div>
                    <div className="text-xs font-mono text-blue-700 mt-0.5">{p.priceLabel}</div>
                    <div className="text-[11px] text-neutral-500 mt-1">
                      {isSame ? 'Active on your account' : '₹0 now · Choose plan'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Included Features */}
          <div className="space-y-2 pt-2 border-t border-neutral-100">
            <div className="text-xs font-bold text-neutral-800">
              Included Tools ({includedTools.length} available — no usage quota limits)
            </div>
            <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-xs">
              {includedTools.map(t => (
                <div key={t.id} className="px-2.5 py-1.5 rounded-lg bg-neutral-50 border border-neutral-200/80 text-neutral-700 truncate">
                  {t.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CHRONOLOGICAL PLAN HISTORY */}
      {tab === 'history' && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-neutral-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-neutral-900">
              Complete Plan Selection History
            </h2>
            <span className="text-xs font-mono text-neutral-500">{planHistory.length} records</span>
          </div>

          {planHistory.length === 0 ? (
            <p className="text-xs sm:text-sm text-neutral-500 py-6 text-center">
              No monthly plans selected yet. Choose Zailo Plus, Zailo Premium, or Zailo Pro anytime — your full chronological history will be preserved here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {planHistory.map(rec => (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">
                        Month {rec.monthNumber}
                      </span>
                      <strong className="text-sm text-neutral-900">{rec.planName}</strong>
                      <span className="font-mono text-neutral-700">&#8377;{rec.monthlyDisplayPrice}/mo</span>
                    </div>
                    <div className="text-neutral-600 flex flex-wrap gap-x-3 gap-y-1">
                      <span>Activated: {fmtDate(rec.activationDate)}</span>
                      <span>Expires: {fmtDate(rec.expiryDate)}</span>
                      <span>Paid: &#8377;{rec.amountCollected || 0}</span>
                    </div>
                    {rec.cancellationDate && (
                      <div className="text-amber-800">
                        Cancelled/Updated: {fmtDate(rec.cancellationDate)}
                        {rec.cancellationReason ? ` — ${rec.cancellationReason}` : ''}
                      </div>
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white border border-neutral-300 font-mono text-[11px] uppercase self-start sm:self-center shrink-0">
                    {rec.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PROFILE EDITING & ACCOUNT PRIVACY / DELETE */}
      {tab === 'settings' && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-neutral-200 space-y-6">
          {/* Edit Real Name */}
          <form onSubmit={handleSaveName} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="profile-real-name" className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                Full Real Name
              </label>
              {nameSaveSuccess && (
                <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                id="profile-real-name"
                type="text"
                value={nameInput}
                onChange={e => setNameInput(e.target.value)}
                maxLength={80}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm text-neutral-900 outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={isSavingName || !nameInput.trim() || nameInput.trim() === displayName}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingName ? 'Saving...' : 'Save'}</span>
              </button>
            </div>
          </form>

          {/* Phone Number Update */}
          <div className="pt-4 border-t border-neutral-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs">
                <div className="font-bold text-neutral-800 uppercase tracking-wider">Mobile Phone Number</div>
                <div className="text-neutral-600 font-mono mt-0.5">
                  {user.phoneNumber || 'Not provided'} (private — hidden from public pages)
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingPhone(v => !v);
                  setPhoneMsg(null);
                }}
                className="px-3 py-1.5 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                {editingPhone ? 'Close' : 'Update Phone Number'}
              </button>
            </div>

            {phoneMsg && (
              <div className={`p-3 rounded-xl text-xs border ${phoneMsg.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                {phoneMsg.text}
              </div>
            )}

            {editingPhone && (
              <form onSubmit={handleSavePhoneNumber} className="flex flex-wrap gap-2">
                <select
                  value={phoneCountry}
                  onChange={e => setPhoneCountry(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-neutral-300 text-xs"
                >
                  {COUNTRY_CODES.map(c => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phoneLocal}
                  onChange={e => setPhoneLocal(e.target.value)}
                  placeholder="New mobile number"
                  className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono"
                />
                <button
                  type="submit"
                  disabled={isSavingPhone}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {isSavingPhone ? 'Saving...' : 'Save Number'}
                </button>
              </form>
            )}
          </div>

          {/* Session Sign Out */}
          <div className="pt-4 border-t border-neutral-100 flex items-center justify-between">
            <div className="text-xs">
              <strong className="text-neutral-900 block">Account Sign Out</strong>
              <span className="text-neutral-500">Sign out on this browser cleanly</span>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="px-3.5 py-2 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Danger Zone: Delete Account */}
          <div className="pt-4 border-t border-neutral-200">
            <div className="p-4 rounded-2xl bg-red-50/70 border border-red-200 space-y-3 text-xs">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-red-950 block">Delete Account Permanently</strong>
                  <p className="text-red-800/90 mt-0.5">
                    Deletes your Firebase profile, subscription records, and usage history permanently per our privacy policy.
                  </p>
                </div>
              </div>
              {deleteError && (
                <div className="p-2 rounded-lg bg-red-100 text-red-900 font-medium">{deleteError}</div>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={e => setDeleteConfirmText(e.target.value)}
                  placeholder={`Type "${displayName}" to confirm`}
                  className="flex-1 px-3 py-2 rounded-xl border border-red-300 bg-white text-neutral-900 outline-none"
                />
                <button
                  type="button"
                  disabled={!isDeleteConfirmed || isDeleting}
                  onClick={handleDeleteAccount}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeleting ? 'Deleting...' : 'Delete Account'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-[11px] text-neutral-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Phone numbers remain strictly private and files process locally on your device.</span>
          </div>
        </div>
      )}

      {/* TAB 5: ADMIN PANEL (VISIBLE ONLY WHEN USER HAS SERVER-VERIFIED ADMIN ROLE) */}
      {tab === 'admin' && user.isAdmin && <AdminPanel />}

      {/* CANCEL SUBSCRIPTION CONFIRMATION DIALOG */}
      {showCancelDialog && (
        <div
          className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCancelDialog(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-neutral-900">Cancel {user.currentPlanName}?</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Because no payment was collected (₹0), cancelling simply ends subscription-only feature access. Your account history and the <strong>10 permanent Free features</strong> always remain available.
            </p>

            <div className="space-y-2 text-xs">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer">
                <input
                  type="radio"
                  name="cancelMode"
                  checked={cancelMode === 'at_expiry'}
                  onChange={() => setCancelMode('at_expiry')}
                  className="mt-0.5"
                />
                <div>
                  <strong className="text-neutral-900 block">Cancel at current expiry date ({fmtDate(user.currentPlanExpiresAt)})</strong>
                  <span className="text-neutral-500">Keep access until the end of this month; marks expired automatically afterwards.</span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 cursor-pointer">
                <input
                  type="radio"
                  name="cancelMode"
                  checked={cancelMode === 'immediate'}
                  onChange={() => setCancelMode('immediate')}
                  className="mt-0.5"
                />
                <div>
                  <strong className="text-neutral-900 block">Cancel immediately</strong>
                  <span className="text-neutral-500">Ends subscription access right away while preserving your history and Free tools.</span>
                </div>
              </label>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-700 block mb-1">
                Optional reason
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="e.g. Switching plans or finished project"
                maxLength={200}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
              />
            </div>

            {cancelError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{cancelError}</div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => setShowCancelDialog(false)}
                className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                Keep Plan
              </button>
              <button
                type="button"
                disabled={isCancelling}
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isCancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Cancellation</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

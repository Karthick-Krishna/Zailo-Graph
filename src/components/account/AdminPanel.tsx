import React, { useEffect, useState } from 'react';
import { callSubscriptionApi } from '../../services/subscriptionService';
import { SUBSCRIPTION_PLAN_LIST, SubscriptionPlanId } from '../../data/subscriptionPlans';
import { Shield, RefreshCw, Users, CheckCircle2, AlertCircle, Eye } from 'lucide-react';

export const AdminPanel: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editPlanId, setEditPlanId] = useState<SubscriptionPlanId>('starter');
  const [editPlanDesc, setEditPlanDesc] = useState(SUBSCRIPTION_PLAN_LIST[0].tagline);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await callSubscriptionApi<{ users: any[] }>('adminListUsers');
      setUsers(res.users || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load admin user records (verify Admin role claim).');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const inspectUser = async (targetUid: string) => {
    setErrorMsg(null);
    try {
      const res = await callSubscriptionApi<any>('adminGetUserDetail', { targetUid });
      setSelectedDetail(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not inspect user history.');
    }
  };

  const handleSavePlanConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg(null);
    setErrorMsg(null);
    try {
      await callSubscriptionApi('adminUpdatePlanConfig', {
        planId: editPlanId,
        description: editPlanDesc,
        active: true,
      });
      setSaveMsg(`Updated "${editPlanId}" plan metadata in Firestore.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update plan configuration.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm font-bold text-neutral-900">
          <Shield className="w-5 h-5 text-blue-600" />
          <span>Authorized Administrator Console (Server-Verified Role)</span>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-white border border-blue-200 hover:bg-blue-100 text-xs font-semibold text-blue-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Records</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Registered Users & Plan Overview */}
      <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-100 flex items-center gap-2 font-bold text-sm text-neutral-900">
          <Users className="w-4 h-4 text-blue-600" />
          <span>Registered Users &amp; Access Plans ({users.length})</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Real Name</th>
                <th className="px-4 py-2.5 font-semibold">Email</th>
                <th className="px-4 py-2.5 font-semibold">Current Plan</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Month #</th>
                <th className="px-4 py-2.5 font-semibold">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {users.map(u => (
                <tr key={u.id} className="hover:bg-neutral-50/60">
                  <td className="px-4 py-2.5 font-semibold text-neutral-900">{u.realName || u.display_name || '—'}</td>
                  <td className="px-4 py-2.5 text-neutral-600 font-mono">{u.email || u.googleEmail}</td>
                  <td className="px-4 py-2.5 font-medium">
                    {u.currentPlanName || 'Free'} {u.currentPlanPrice ? `(₹${u.currentPlanPrice})` : ''}
                  </td>
                  <td className="px-4 py-2.5 uppercase font-mono text-[11px]">{u.currentPlanStatus || 'none'}</td>
                  <td className="px-4 py-2.5 font-mono">{u.currentPlanMonthNumber || 0}</td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => inspectUser(u.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-blue-50 text-blue-700 font-semibold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>History</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected User Plan History & Cancellation Audit */}
      {selectedDetail && (
        <div className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50/60 space-y-3 text-xs">
          <div className="font-bold text-neutral-900">
            Account Inspection: {selectedDetail.profile?.realName || selectedDetail.profile?.email}
          </div>
          <div className="p-3 rounded-xl bg-white border border-neutral-200 space-y-1.5">
            <div className="font-semibold text-neutral-800">
              Plan History ({selectedDetail.planHistory?.length || 0} records)
            </div>
            {(selectedDetail.planHistory || []).map((rec: any) => (
              <div key={rec.id} className="p-2 rounded-lg bg-neutral-50 border border-neutral-100">
                Month {rec.monthNumber}: <strong>{rec.planName}</strong> (₹{rec.monthlyDisplayPrice}) &middot;{' '}
                <span className="uppercase font-mono">{rec.status}</span>
                {rec.cancellationReason && <div className="text-red-700">Reason: {rec.cancellationReason}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manage Plan Descriptions */}
      <form onSubmit={handleSavePlanConfig} className="p-4 rounded-2xl border border-neutral-200 bg-white space-y-3 text-xs">
        <div className="font-bold text-sm text-neutral-900">Publish Subscription Plan Catalog Metadata</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={editPlanId}
            onChange={e => {
              const id = e.target.value as SubscriptionPlanId;
              setEditPlanId(id);
              const found = SUBSCRIPTION_PLAN_LIST.find(p => p.id === id);
              if (found) setEditPlanDesc(found.tagline);
            }}
            className="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold"
          >
            {SUBSCRIPTION_PLAN_LIST.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.priceLabel})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={editPlanDesc}
            onChange={e => setEditPlanDesc(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-xl border border-neutral-300 text-xs"
            placeholder="Plan catalog description..."
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
          >
            Save Catalog Entry
          </button>
          {saveMsg && (
            <span className="text-emerald-700 font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>{saveMsg}</span>
            </span>
          )}
        </div>
      </form>
    </div>
  );
};

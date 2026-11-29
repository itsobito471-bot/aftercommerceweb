'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  getInfluencersFilter, 
  updateInfluencer, 
  encodeQuery,
  getAllPayoutRequests,
  processAdminPayout,
  rejectAdminPayout,
  getReferralSettings,
  updateReferralSettings,
  uploadPayoutProofScreenshot,
  AdminPayoutItem
} from '@/services/adminApi';
import { useCharacterStore } from '@/store/characterStore';

export default function InfluencerListPage() {
  const router = useRouter();
  
  // Navigation Tab State: 'influencers' | 'payouts' | 'settings'
  const [activeTab, setActiveTab] = useState<'influencers' | 'payouts' | 'settings'>('influencers');

  // Component State (Influencers)
  const [influencers, setInfluencers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchValue, setSearchValue] = useState('');
  
  // Pagination State
  const [total, setTotal] = useState(0);
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Status Change Confirmation Modal State
  const [statusConfirmItem, setStatusConfirmItem] = useState<any | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Mascot Guide
  const { setEmotion, speak } = useCharacterStore();

  // Metrics
  const [metrics, setMetrics] = useState({
    totalCount: 0,
    activeCount: 0,
    totalReferrals: 0,
    totalEarnings: 0,
  });

  // Student Payouts State
  const [payoutRequests, setPayoutRequests] = useState<AdminPayoutItem[]>([]);
  const [isLoadingPayouts, setIsLoadingPayouts] = useState(false);
  const [payoutFilterStatus, setPayoutFilterStatus] = useState<string>('ALL');
  const [selectedPayoutForPay, setSelectedPayoutForPay] = useState<AdminPayoutItem | null>(null);
  const [selectedPayoutForReject, setSelectedPayoutForReject] = useState<AdminPayoutItem | null>(null);
  const [viewingProofUrl, setViewingProofUrl] = useState<string | null>(null);
  const [viewingProofItem, setViewingProofItem] = useState<AdminPayoutItem | null>(null);

  // Process Payout Form Fields
  const [adminTransactionId, setAdminTransactionId] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofFilePreview, setProofFilePreview] = useState<string | null>(null);
  const [isProcessingPayout, setIsProcessingPayout] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejectingPayout, setIsRejectingPayout] = useState(false);

  // Referral Settings State
  const [referralSettings, setReferralSettingsState] = useState({
    referral_unlock_months: 1,
    referral_discount_percentage: 10,
    referral_commission_percentage: 15,
    minimum_withdrawal_amount: 500,
  });
  const [isLoadingSettings, setIsLoadingSettings] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSuccessMsg, setSettingsSuccessMsg] = useState<string | null>(null);

  const loadData = async (searchVal = searchValue, page = pageIndex, size = pageSize) => {
    try {
      setIsLoading(true);
      
      const filterObj = {
        page: page,
        limit: size,
        search: searchVal
      };

      const q = encodeQuery(filterObj);
      const res = await getInfluencersFilter(q);
      
      if (res?.success) {
        setInfluencers(res.data || []);
        
        const pagination = (res as any).pagination;
        if (pagination) {
          setTotal(pagination.totalRecords || 0);
        } else {
          setTotal(res.data?.length || 0);
        }

        const list = res.data || [];
        const active = list.filter((i: any) => i.is_active).length;
        
        let referrals = 0;
        let earnings = 0;
        list.forEach((i: any) => {
          const profile = i.influencer_profile;
          if (profile?.metrics) {
            referrals += profile.metrics.total_referrals || 0;
            earnings += profile.metrics.total_earnings || 0;
          }
        });

        setMetrics({
          totalCount: pagination?.totalRecords || list.length,
          activeCount: active,
          totalReferrals: referrals,
          totalEarnings: earnings
        });
      }
    } catch (err) {
      console.error('Failed to load influencers', err);
      speak('Error! Failed to retrieve affiliate influencer records.', 4000);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPayouts = async (status = payoutFilterStatus) => {
    try {
      setIsLoadingPayouts(true);
      const statusParam = status === 'ALL' ? undefined : status;
      const res = await getAllPayoutRequests(statusParam);
      if (res?.success) {
        setPayoutRequests(res.data || []);
      }
    } catch (err) {
      console.error('Failed to load payouts', err);
    } finally {
      setIsLoadingPayouts(false);
    }
  };

  const loadSettings = async () => {
    try {
      setIsLoadingSettings(true);
      const res = await getReferralSettings();
      if (res?.success && res.data) {
        setReferralSettingsState({
          referral_unlock_months: res.data.referral_unlock_months ?? 1,
          referral_discount_percentage: res.data.referral_discount_percentage ?? 10,
          referral_commission_percentage: res.data.referral_commission_percentage ?? 15,
          minimum_withdrawal_amount: res.data.minimum_withdrawal_amount ?? 500,
        });
      }
    } catch (err) {
      console.error('Failed to load referral settings', err);
    } finally {
      setIsLoadingSettings(false);
    }
  };

  useEffect(() => {
    loadData(searchValue, pageIndex, pageSize);
    loadPayouts();
    loadSettings();
  }, [pageIndex, pageSize]);

  const executeToggleStatus = async () => {
    if (!statusConfirmItem) return;
    try {
      setIsUpdatingStatus(true);
      setEmotion('thinking');
      const newStatus = !statusConfirmItem.is_active;
      const res = await updateInfluencer(statusConfirmItem._id, { is_active: newStatus });
      
      if (res.success) {
        setEmotion('celebrating');
        speak(`Success! Influencer ${statusConfirmItem.name} has been ${newStatus ? 'Activated' : 'Deactivated'}.`, 3500);
        setStatusConfirmItem(null);
        loadData();
      }
    } catch (err) {
      console.error('Failed to update influencer status', err);
      speak('Error! Failed to toggle partner active status.', 4000);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Proof Screenshot File Picker
  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setProofFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setProofFilePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  // Process Payout Execution (Upload Screenshot SS + Mark Paid)
  const handleConfirmProcessPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayoutForPay) return;

    if (!proofFile) {
      alert('Please attach the payment proof screenshot (SS) before marking as paid.');
      return;
    }

    if (!adminTransactionId.trim()) {
      alert('Please enter the UTR / Transaction ID.');
      return;
    }

    try {
      setIsProcessingPayout(true);
      // 1. Upload screenshot
      const uploadRes = await uploadPayoutProofScreenshot(proofFile);
      if (!uploadRes?.success || !uploadRes.data?.url) {
        alert('Failed to upload screenshot. Please retry.');
        return;
      }

      // 2. Process payout on backend
      const res = await processAdminPayout(selectedPayoutForPay._id, {
        admin_transaction_id: adminTransactionId.trim(),
        payment_proof_url: uploadRes.data.url,
        admin_note: adminNote.trim() || undefined
      });

      if (res?.success) {
        setSelectedPayoutForPay(null);
        setProofFile(null);
        setProofFilePreview(null);
        setAdminTransactionId('');
        setAdminNote('');
        loadPayouts();
        speak('Payment confirmed! Receipt screenshot is now accessible by the candidate.', 4000);
      }
    } catch (err: any) {
      console.error('Process payout error:', err);
      alert(err.response?.data?.message || 'Failed to process payout.');
    } finally {
      setIsProcessingPayout(false);
    }
  };

  // Reject Payout Execution
  const handleConfirmRejectPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayoutForReject) return;

    try {
      setIsRejectingPayout(true);
      const res = await rejectAdminPayout(selectedPayoutForReject._id, {
        reason: rejectReason.trim() || 'Payout request rejected by administration.'
      });

      if (res?.success) {
        setSelectedPayoutForReject(null);
        setRejectReason('');
        loadPayouts();
        speak('Payout rejected. Funds have been refunded to the student wallet.', 3500);
      }
    } catch (err: any) {
      console.error('Reject payout error:', err);
      alert(err.response?.data?.message || 'Failed to reject payout.');
    } finally {
      setIsRejectingPayout(false);
    }
  };

  // Save Referral Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSavingSettings(true);
      setSettingsSuccessMsg(null);
      const res = await updateReferralSettings(referralSettings);
      if (res?.success) {
        setSettingsSuccessMsg('Referral unlock schedule & commission percentages updated successfully!');
        setTimeout(() => setSettingsSuccessMsg(null), 3500);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save referral settings.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const pendingPayoutCount = payoutRequests.filter(p => p.status === 'PENDING').length;
  const totalPages = Math.ceil(total / pageSize) || 1;

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl">
      
      {/* Page Header */}
      <div className="page-header animate-header select-none">
        <div className="header-content">
          <div className="page-label-wrap mb-1 flex items-center gap-1.5">
            <span className="text-[#1E3494] dark:text-indigo-400 font-extrabold uppercase tracking-widest text-[10px]">
              FINANCE & GROWTH
            </span>
            <span className="text-slate-400 text-xs">›</span>
            <span className="text-slate-500 dark:text-slate-400 text-[10px] font-semibold">
              Partners & Payouts
            </span>
          </div>
          <h1 className="page-title text-[var(--color-text-primary)] font-bold tracking-tight">
            Affiliates, Student Referrals & Payouts
          </h1>
          <p className="page-subtitle text-slate-500 dark:text-slate-400 mt-1">
            Manage influencer affiliates, process candidate wallet withdrawals with payment screenshot proofs, and configure referral unlock rules.
          </p>
        </div>

        {activeTab === 'influencers' && (
          <button 
            onClick={() => router.push('/admin/affiliates/influencer-form')}
            className="btn-primary flex items-center gap-2 px-6 py-2.5"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>Add Influencer</span>
          </button>
        )}
      </div>

      {/* ── TOP SECTION NAVIGATION TABS ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('influencers')}
          className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'influencers'
              ? 'bg-[#1E3494] text-white shadow-md shadow-blue-900/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>🌟</span>
          <span>Influencer Affiliates</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('payouts');
            loadPayouts();
          }}
          className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'payouts'
              ? 'bg-[#1E3494] text-white shadow-md shadow-blue-900/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>💸</span>
          <span>Student Payout Requests</span>
          {pendingPayoutCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500 text-slate-900 animate-pulse">
              {pendingPayoutCount} Pending
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('settings');
            loadSettings();
          }}
          className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-[#1E3494] text-white shadow-md shadow-blue-900/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>⚙️</span>
          <span>Referral & Unlock Policy</span>
        </button>
      </div>

      {/* ═══════════════════════════════════════════════
          TAB 1: INFLUENCER PARTNERS
      ═══════════════════════════════════════════════ */}
      {activeTab === 'influencers' && (
        <div className="glass-card animate-card-enter">
          
          {/* Search bar */}
          <div className="relative w-full max-w-[280px] flex items-center mb-6 select-none">
            <svg className="absolute left-3.5 text-[var(--color-text-subtle)] pointer-events-none" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input 
              type="text" 
              value={searchValue}
              onChange={(e) => {
                setSearchValue(e.target.value);
                setPageIndex(1);
                loadData(e.target.value, 1, pageSize);
              }}
              className="glass-input pl-10 pr-4 py-2 text-sm font-medium" 
              placeholder="Search influencers..." 
            />
          </div>

          {/* Table View */}
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex h-32 items-center justify-center">
                <div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
              </div>
            ) : influencers.length === 0 ? (
              <div className="py-12 text-center text-slate-500 select-none">
                No influencers found matching parameters.
              </div>
            ) : (
              <table className="glass-table">
                <thead>
                  <tr className="select-none">
                    <th className="px-6 py-4">Influencer Name</th>
                    <th className="px-6 py-4">Referral Code</th>
                    <th className="px-6 py-4">Rates (Disc / Comm)</th>
                    <th className="px-6 py-4">Performance</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {influencers.map((inf) => {
                    const profile = inf.influencer_profile || {};
                    const metricsData = profile.metrics || {};
                    return (
                      <tr key={inf._id} className="hover:bg-slate-800/10 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                          {inf.name}
                          <span className="block text-xs font-normal text-slate-400">{inf.email}</span>
                        </td>
                        <td className="px-6 py-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                          {profile.referral_code || 'N/A'}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs">
                          {profile.discount_percentage || 0}% / {profile.commission_percentage || 0}%
                        </td>
                        <td className="px-6 py-4 text-xs font-mono">
                          <div>{metricsData.total_referrals || 0} Referrals</div>
                          <div className="text-emerald-600 font-bold">₹{metricsData.total_earnings || 0} Earned</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                            inf.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {inf.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setStatusConfirmItem(inf)}
                            className="text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                          >
                            {inf.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════
          TAB 2: STUDENT PAYOUT REQUESTS & SCREENSHOT ATTACHMENT
      ═══════════════════════════════════════════════ */}
      {activeTab === 'payouts' && (
        <div className="space-y-6 animate-fade-in">
          
          {/* Status Filter Bar */}
          <div className="flex items-center gap-3">
            {['ALL', 'PENDING', 'PAID', 'REJECTED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setPayoutFilterStatus(st);
                  loadPayouts(st);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  payoutFilterStatus === st
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="glass-card animate-card-enter">
            <div className="overflow-x-auto">
              {isLoadingPayouts ? (
                <div className="flex h-32 items-center justify-center">
                  <div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
                </div>
              ) : payoutRequests.length === 0 ? (
                <div className="py-12 text-center text-slate-500">
                  No withdrawal requests in this category.
                </div>
              ) : (
                <table className="glass-table">
                  <thead>
                    <tr className="select-none">
                      <th className="px-6 py-4">Candidate</th>
                      <th className="px-6 py-4">Amount</th>
                      <th className="px-6 py-4">Method & Details</th>
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payoutRequests.map((p) => (
                      <tr key={p._id} className="hover:bg-slate-800/10 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900 dark:text-white">{p.user_id?.name || 'Candidate'}</div>
                          <div className="text-xs text-slate-400">{p.user_id?.email}</div>
                          {p.user_id?.phone && <div className="text-xs text-slate-500 font-mono">{p.user_id.phone}</div>}
                        </td>
                        <td className="px-6 py-4 font-mono font-extrabold text-base text-emerald-600">
                          ₹{p.amount}
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-mono text-[10px] font-bold mr-2">
                            {p.payout_method}
                          </span>
                          <span className="text-xs font-mono text-slate-800 dark:text-slate-200 break-words">
                            {p.payout_details}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs font-mono text-slate-500">
                          {new Date(p.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                            p.status === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : p.status === 'REJECTED'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          {p.status === 'PENDING' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPayoutForPay(p);
                                  setAdminTransactionId('');
                                  setAdminNote('');
                                  setProofFile(null);
                                  setProofFilePreview(null);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                              >
                                Pay & Attach SS 📎
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPayoutForReject(p);
                                  setRejectReason('');
                                }}
                                className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          ) : p.payment_proof_url ? (
                            <button
                              type="button"
                              onClick={() => {
                                setViewingProofUrl(p.payment_proof_url || null);
                                setViewingProofItem(p);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs hover:bg-blue-100 transition-colors cursor-pointer"
                            >
                              👁️ View SS Proof
                            </button>
                          ) : (
                            <span className="text-slate-400 text-xs italic">Completed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════
          TAB 3: REFERRAL & UNLOCK POLICY SETTINGS
      ═══════════════════════════════════════════════ */}
      {activeTab === 'settings' && (
        <div className="glass-card animate-card-enter max-w-3xl">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              ⚙️ Referral Unlock & Commission Policy
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Configure student referral code unlock timing after course completion, buyer discount percentages, and minimum withdrawal thresholds.
            </p>
          </div>

          {settingsSuccessMsg && (
            <div className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 font-semibold text-xs flex items-center gap-2">
              <span>✓</span>
              <span>{settingsSuccessMsg}</span>
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-6">
            
            {/* Rule 1: Unlock Duration */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                Referral Code Unlock Duration (Months after Course Completion)
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                Students can only access and share their referral code this many months after they have completely graduated from a course.
              </p>
              <div className="flex items-center gap-3 max-w-xs">
                <input
                  type="number"
                  min={0}
                  max={24}
                  required
                  value={referralSettings.referral_unlock_months}
                  onChange={(e) => setReferralSettingsState({
                    ...referralSettings,
                    referral_unlock_months: Number(e.target.value)
                  })}
                  className="w-24 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-center"
                />
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Month(s)</span>
              </div>
            </div>

            {/* Rule 2: Buyer Discount Percentage */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                Buyer Discount Percentage (%)
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                Discount applied to course checkout when a friend enters a valid student referral code.
              </p>
              <div className="flex items-center gap-3 max-w-xs">
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={referralSettings.referral_discount_percentage}
                  onChange={(e) => setReferralSettingsState({
                    ...referralSettings,
                    referral_discount_percentage: Number(e.target.value)
                  })}
                  className="w-24 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-center"
                />
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">% Discount</span>
              </div>
            </div>

            {/* Rule 3: Student Commission Percentage */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                Student Referral Commission Rate (%)
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                Cash commission percentage credited into the student&apos;s wallet on every enrollment completed with their code.
              </p>
              <div className="flex items-center gap-3 max-w-xs">
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={referralSettings.referral_commission_percentage}
                  onChange={(e) => setReferralSettingsState({
                    ...referralSettings,
                    referral_commission_percentage: Number(e.target.value)
                  })}
                  className="w-24 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-center"
                />
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">% Cash Commission</span>
              </div>
            </div>

            {/* Rule 4: Minimum Withdrawal Threshold */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                Minimum Wallet Payout Threshold (₹)
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                Minimum balance students must hold in their wallet before submitting a withdrawal request.
              </p>
              <div className="flex items-center gap-3 max-w-xs">
                <input
                  type="number"
                  min={50}
                  max={50000}
                  required
                  value={referralSettings.minimum_withdrawal_amount}
                  onChange={(e) => setReferralSettingsState({
                    ...referralSettings,
                    minimum_withdrawal_amount: Number(e.target.value)
                  })}
                  className="w-24 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-center"
                />
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">INR (₹)</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSavingSettings}
                className="btn-primary px-8 py-3 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSavingSettings ? 'Saving Policy...' : 'Save Settings Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── PROCESS PAYOUT MODAL (WITH SCREENSHOT SS UPLOAD) ── */}
      {selectedPayoutForPay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] p-6 shadow-2xl animate-card-enter">
            <button
              type="button"
              onClick={() => setSelectedPayoutForPay(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            >
              ✕
            </button>

            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 text-blue-700 uppercase mb-2 inline-block">
              FINANCE FULFILLMENT
            </span>

            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1">
              Process Student Payout
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Payout of <strong className="text-emerald-600 font-mono">₹{selectedPayoutForPay.amount}</strong> to {selectedPayoutForPay.user_id?.name}
            </p>

            {/* Recipient Payout Info */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5 mb-4">
              <div className="text-[10px] font-mono uppercase text-slate-400 font-bold">RECIPIENT DETAILS</div>
              <div className="font-bold text-slate-900 dark:text-white">
                Method: {selectedPayoutForPay.payout_method}
              </div>
              <div className="font-mono text-blue-600 dark:text-blue-400 break-words">
                {selectedPayoutForPay.payout_details}
              </div>
            </div>

            <form onSubmit={handleConfirmProcessPayout} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Bank / UPI Transaction ID (UTR) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={adminTransactionId}
                  onChange={(e) => setAdminTransactionId(e.target.value)}
                  placeholder="e.g. UTR19827364812"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>

              {/* Payment Proof Screenshot (SS) File Attachment */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Proof Screenshot (SS) <span className="text-red-500">*</span>
                </label>
                <p className="text-[11px] text-slate-400 mb-2">
                  Attach receipt screenshot so candidate can verify transaction in their app.
                </p>
                
                <label className="w-full p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 flex flex-col items-center justify-center gap-2 cursor-pointer bg-slate-50 dark:bg-slate-900/60 transition-colors">
                  {proofFilePreview ? (
                    <div className="relative max-h-32 overflow-hidden rounded-lg">
                      <img src={proofFilePreview} alt="Proof preview" className="max-h-32 object-contain" />
                    </div>
                  ) : (
                    <>
                      <span className="text-2xl">📸</span>
                      <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">Upload Transfer Screenshot</span>
                    </>
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={handleProofFileChange} />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Admin Note (Optional)
                </label>
                <input
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="e.g. Sent via IMPS"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedPayoutForPay(null)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessingPayout}
                  className="w-1/2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isProcessingPayout ? 'Uploading & Saving...' : 'Confirm Payment ✓'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── REJECT PAYOUT MODAL ── */}
      {selectedPayoutForReject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
          <div className="relative w-full max-w-sm rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1526] p-6 shadow-2xl animate-card-enter">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
              Reject Payout Request
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              The requested amount of ₹{selectedPayoutForReject.amount} will be refunded back to the candidate&apos;s wallet balance immediately.
            </p>

            <form onSubmit={handleConfirmRejectPayout} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Reason for Rejection</label>
                <textarea
                  rows={2}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Invalid UPI ID provided."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs resize-none"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedPayoutForReject(null)}
                  className="w-1/2 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRejectingPayout}
                  className="w-1/2 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isRejectingPayout ? 'Rejecting...' : 'Reject & Refund'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── VIEW SS PROOF MODAL ── */}
      {viewingProofUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl text-center">
            <button
              type="button"
              onClick={() => {
                setViewingProofUrl(null);
                setViewingProofItem(null);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
            >
              ✕
            </button>

            <h3 className="text-lg font-bold text-slate-900 mb-2">
              Payment Screenshot Proof (SS)
            </h3>
            
            <div className="max-h-80 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center mb-4">
              <img src={viewingProofUrl} alt="Receipt proof" className="max-h-80 object-contain" />
            </div>

            {viewingProofItem?.admin_transaction_id && (
              <div className="text-xs font-mono font-bold text-slate-800 mb-4">
                UTR: {viewingProofItem.admin_transaction_id}
              </div>
            )}

            <a
              href={viewingProofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-md"
            >
              Open Full Screenshot ↗
            </a>
          </div>
        </div>
      )}

      {/* STATUS TOGGLE CONFIRMATION MODAL */}
      {statusConfirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div 
            onClick={() => setStatusConfirmItem(null)}
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-md"
          ></div>
          
          <div className="relative w-full max-w-sm rounded-2xl border border-slate-800/80 bg-slate-900/90 p-6 shadow-2xl backdrop-blur-xl animate-card-enter">
            <div className="flex flex-col items-center text-center">
              <div className={`flex h-12 w-12 items-center justify-center rounded-full ${statusConfirmItem.is_active ? 'bg-amber-500/10 text-amber-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              
              <h3 className="mt-4 text-lg font-bold text-white">
                {statusConfirmItem.is_active ? 'Deactivate Affiliate' : 'Activate Affiliate'}
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                Are you sure you want to {statusConfirmItem.is_active ? 'deactivate' : 'activate'} <strong className="text-white">{statusConfirmItem.name}</strong>?
                {statusConfirmItem.is_active ? ' Active referrals and student discounts will stop working immediately.' : ' The referral code and discount terms will take effect immediately.'}
              </p>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setStatusConfirmItem(null)}
                disabled={isUpdatingStatus}
                className="flex-1 rounded-lg border border-slate-800 bg-slate-950/30 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800/60 transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={executeToggleStatus}
                disabled={isUpdatingStatus}
                className={`flex-1 rounded-lg py-2.5 text-sm font-semibold text-white shadow-lg transition-all disabled:opacity-50 ${
                  statusConfirmItem.is_active ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/15' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/15'
                }`}
              >
                {isUpdatingStatus ? 'Processing...' : statusConfirmItem.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

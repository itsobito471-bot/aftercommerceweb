"use client";

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Navbar from '@/components/landing/Navbar';
import MascotLoader from '@/components/common/MascotLoader';
import { 
  getUserToken, 
  getCandidateDashboardData, 
  CandidateDashboardData,
  getStudentKycForm,
  getStudentKycStatus,
  submitStudentKyc,
  uploadStudentDocument,
  updateStudentProfile,
  getStudentReferralStatus,
  customizeStudentReferralCode,
  getStudentWalletLedger,
  submitStudentWithdrawal,
  StudentReferralStatus,
  StudentWalletLedger,
  StudentKycFormData
} from '@/services/userApi';
import mascotImg from '@/assets/images/mascot-atlas.png';

function CandidateDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboardData, setDashboardData] = useState<CandidateDashboardData | null>(null);

  // Active Tab: 'expedition' | 'profile' | 'referrals' | 'wallet'
  const [activeTab, setActiveTab] = useState<'expedition' | 'profile' | 'referrals' | 'wallet'>(() => {
    const requested = searchParams?.get('tab');
    if (requested === 'profile' || requested === 'referrals' || requested === 'wallet') {
      return requested;
    }
    return 'expedition';
  });

  // Certificate Modal State
  const [selectedCert, setSelectedCert] = useState<{
    credential_id: string;
    course_title: string;
    student_name: string;
    issued_at: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Profile & KYC States
  const [kycFormData, setKycFormData] = useState<StudentKycFormData | null>(null);
  const [kycStatus, setKycStatus] = useState<any>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [editPhone, setEditPhone] = useState('');
  const [editName, setEditName] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);

  // Referral Program States
  const [referralStatus, setReferralStatus] = useState<StudentReferralStatus | null>(null);
  const [customCodeInput, setCustomCodeInput] = useState('');
  const [isSavingCustomCode, setIsSavingCustomCode] = useState(false);
  const [customCodeMsg, setCustomCodeMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [copiedReferralCode, setCopiedReferralCode] = useState(false);

  // Wallet & Payout States
  const [walletLedger, setWalletLedger] = useState<StudentWalletLedger | null>(null);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [withdrawMethod, setWithdrawMethod] = useState<'UPI' | 'BANK_TRANSFER'>('UPI');
  const [withdrawDetails, setWithdrawDetails] = useState('');
  const [isSubmittingWithdraw, setIsSubmittingWithdraw] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [viewingProofUrl, setViewingProofUrl] = useState<string | null>(null);
  const [viewingProofDetails, setViewingProofDetails] = useState<any | null>(null);

  useEffect(() => {
    const token = getUserToken();
    if (!token) {
      router.replace('/onboarding?redirect=/dashboard');
      return;
    }

    async function loadAllDashboardData() {
      try {
        setLoading(true);
        setError(null);

        const [dashRes, kycRes, kycFormRes, refRes, walletRes] = await Promise.all([
          getCandidateDashboardData().catch(() => null),
          getStudentKycStatus().catch(() => null),
          getStudentKycForm().catch(() => null),
          getStudentReferralStatus().catch(() => null),
          getStudentWalletLedger().catch(() => null),
        ]);

        if (dashRes?.success && dashRes.data) {
          setDashboardData(dashRes.data);
          setEditName(dashRes.data.student.name || '');
          setEditPhone(dashRes.data.student.phone || '');
        } else {
          setError(dashRes?.message || 'Unable to retrieve dashboard metrics.');
        }

        if (kycRes) setKycStatus(kycRes);
        if (kycFormRes?.success && kycFormRes.data) setKycFormData(kycFormRes.data);
        if (refRes?.success && refRes.data) {
          setReferralStatus(refRes.data);
          if (refRes.data.referral_code) setCustomCodeInput(refRes.data.referral_code);
        }
        if (walletRes?.success && walletRes.data) setWalletLedger(walletRes.data);

      } catch (err: any) {
        console.error('Dashboard loading error:', err);
        setError(err.response?.data?.message || 'Failed to connect to candidate learning engine.');
      } finally {
        setLoading(false);
      }
    }

    loadAllDashboardData();
  }, [router]);

  // Sync tab from search params
  useEffect(() => {
    const t = searchParams?.get('tab');
    if (t === 'profile' || t === 'referrals' || t === 'wallet' || t === 'expedition') {
      setActiveTab(t as any);
    }
  }, [searchParams]);

  const copyCredential = (credId: string) => {
    navigator.clipboard.writeText(credId);
    setCopiedId(credId);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const copyReferralCode = () => {
    if (referralStatus?.referral_code) {
      navigator.clipboard.writeText(referralStatus.referral_code);
      setCopiedReferralCode(true);
      setTimeout(() => setCopiedReferralCode(false), 2500);
    }
  };

  const copyReferralLink = () => {
    if (referralStatus?.referral_code && typeof window !== 'undefined') {
      const link = `${window.location.origin}/courses?ref=${referralStatus.referral_code}`;
      navigator.clipboard.writeText(link);
      setCopiedReferralCode(true);
      setTimeout(() => setCopiedReferralCode(false), 2500);
    }
  };

  // Avatar Upload Handler
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingAvatar(true);
      const reader = new FileReader();
      reader.onloadend = () => setAvatarPreview(reader.result as string);
      reader.readAsDataURL(file);

      const uploadRes = await uploadStudentDocument(file);
      if (uploadRes?.success && uploadRes.data?.url) {
        await updateStudentProfile({ avatar_url: uploadRes.data.url });
        if (dashboardData) {
          setDashboardData({
            ...dashboardData,
            student: {
              ...dashboardData.student,
              avatar_url: uploadRes.data.url,
            } as any
          });
        }
        setProfileSuccessMsg('Profile photo updated successfully!');
        setTimeout(() => setProfileSuccessMsg(null), 3000);
      }
    } catch (err: any) {
      console.error('Avatar upload failed:', err);
      alert('Failed to upload profile photo.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Update Profile Name & Phone
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSavingProfile(true);
      const res = await updateStudentProfile({
        name: editName,
        phone: editPhone,
      });
      if (res?.success) {
        setProfileSuccessMsg('Profile details saved successfully!');
        setTimeout(() => setProfileSuccessMsg(null), 3000);
      }
    } catch (err: any) {
      console.error('Save profile error:', err);
      alert(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Customize Referral Code
  const handleSaveCustomCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCodeInput.trim()) return;
    try {
      setIsSavingCustomCode(true);
      setCustomCodeMsg(null);
      const res = await customizeStudentReferralCode(customCodeInput.trim());
      if (res?.success) {
        setCustomCodeMsg({ text: 'Referral code updated successfully!', error: false });
        if (referralStatus) {
          setReferralStatus({ ...referralStatus, referral_code: res.data.referral_code });
        }
      }
    } catch (err: any) {
      setCustomCodeMsg({
        text: err.response?.data?.message || 'Failed to update referral code. It may already be taken.',
        error: true,
      });
    } finally {
      setIsSavingCustomCode(false);
    }
  };

  // Submit Withdrawal Request
  const handleSubmitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number(withdrawAmount);
    const minWithdrawal = referralStatus?.minimum_withdrawal || 500;
    const availableBalance = walletLedger?.wallet_balance || 0;

    if (!amountNum || isNaN(amountNum) || amountNum < minWithdrawal) {
      setWithdrawError(`Minimum payout request amount is ₹${minWithdrawal}.`);
      return;
    }

    if (amountNum > availableBalance) {
      setWithdrawError(`Insufficient wallet balance. Available: ₹${availableBalance}`);
      return;
    }

    if (!withdrawDetails.trim()) {
      setWithdrawError('Please provide your payout details (UPI ID or Bank Details).');
      return;
    }

    try {
      setIsSubmittingWithdraw(true);
      setWithdrawError(null);
      const res = await submitStudentWithdrawal({
        amount: amountNum,
        payout_method: withdrawMethod,
        payout_details: withdrawDetails.trim(),
      });

      if (res?.success) {
        setShowWithdrawModal(false);
        setWithdrawAmount('');
        setWithdrawDetails('');
        // Reload wallet ledger
        const updatedWallet = await getStudentWalletLedger();
        if (updatedWallet?.success) setWalletLedger(updatedWallet.data);
        alert('🎉 Withdrawal request submitted! Our finance team will process payment and attach screenshot proof in your portal.');
      }
    } catch (err: any) {
      setWithdrawError(err.response?.data?.message || 'Failed to submit withdrawal request.');
    } finally {
      setIsSubmittingWithdraw(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-['Poppins',sans-serif] relative overflow-hidden">
        <Navbar isLoggedIn={true} />
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl pointer-events-none animate-pulse-glow" />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-slate-800 relative z-10">
          <MascotLoader
            variant="loading"
            size="md"
            title="Loading Your Candidate Hub"
            subtitle="Synchronizing learning streak, KYC credentials, referrals, and student wallet."
            showBadge={true}
          />
        </div>
      </div>
    );
  }

  const student = dashboardData?.student;
  const streak = dashboardData?.streak;
  const metrics = dashboardData?.metrics;
  const activeCourses = dashboardData?.active_courses || [];
  const completedCourses = dashboardData?.completed_courses || [];

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-slate-900 font-['Poppins',sans-serif] relative overflow-x-hidden selection:bg-blue-600 selection:text-white">
      
      {/* ── SIGNATURE DOTTED MATRIX BACKGROUND (MATCHING LANDING PAGE) ── */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(30, 41, 59, 0.22) 1.2px, transparent 1.2px)',
          backgroundSize: '28px 28px',
          backgroundColor: '#F8F9FC'
        }}
      />
      
      <div className="fixed top-20 -left-20 w-80 h-80 bg-blue-400/10 rounded-full blur-3xl pointer-events-none animate-float-slow" />
      <div className="fixed top-96 -right-20 w-96 h-96 bg-orange-400/10 rounded-full blur-3xl pointer-events-none animate-float-slow" style={{ animationDelay: '2s' }} />

      <Navbar isLoggedIn={true} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-24 relative z-10">
        
        {/* ── 1. CANDIDATE PROFILE HEADER & AVATAR BADGE ── */}
        <section 
          className="bg-white/90 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all p-6 sm:p-8 mb-6 relative overflow-hidden animate-fade-in-up"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            
            {/* Student Info & Live Avatar */}
            <div className="flex items-start sm:items-center gap-4 sm:gap-5">
              <div className="relative group shrink-0">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-[#1E3494] via-[#2563EB] to-[#4A63CC] text-white flex items-center justify-center font-extrabold text-2xl sm:text-3xl shadow-lg shadow-blue-900/20 overflow-hidden border-2 border-white">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (student as any)?.avatar_url ? (
                    <img src={(student as any).avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span>{student?.name ? student.name.slice(0, 2).toUpperCase() : 'AC'}</span>
                  )}
                </div>

                {/* Live photo update button overlay */}
                <label className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-700 border-2 border-white flex items-center justify-center text-white cursor-pointer shadow-md transition-all hover:scale-110" title="Change Photo">
                  <span className="text-xs">📷</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                </label>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase bg-blue-50 text-blue-700 border border-blue-200">
                    {student?.scout_rank || 'PROFESSIONAL CADET // LEVEL 1'}
                  </span>
                  
                  {kycStatus?.is_kyc_completed ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>KYC Verified Candidate ✓</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                      <span>KYC Pending Submission</span>
                    </span>
                  )}
                </div>

                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-[#111827]">
                  Welcome back, {student?.name || 'Candidate'} 👋
                </h1>
                
                <p className="text-xs text-slate-500 font-medium mt-1 flex flex-wrap items-center gap-2 sm:gap-4">
                  <span>{student?.email}</span>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <span>ID: AC-STU-{student?._id ? student._id.slice(-6).toUpperCase() : '90214'}</span>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <span>Wallet: <strong className="text-emerald-600 font-mono">₹{walletLedger?.wallet_balance || 0}</strong></span>
                </p>
              </div>
            </div>

            {/* Quick Actions & Mascot Accent */}
            <div className="flex items-center gap-3">
              <div className="hidden xl:block w-14 h-14 relative animate-float-slow mr-1 rounded-2xl overflow-hidden border-2 border-white shadow-md bg-white">
                <Image
                  src={mascotImg}
                  alt="Student Mascot"
                  width={56}
                  height={56}
                  className="w-full h-full object-cover object-top"
                />
              </div>

              <Link
                href="/courses"
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all flex items-center gap-1.5 hover:-translate-y-0.5"
              >
                <span>Browse Courses</span>
                <span>→</span>
              </Link>

              {activeCourses.length > 0 && (
                <Link
                  href={`/learn/${activeCourses[0].course._id}`}
                  className="px-5 py-2.5 rounded-xl bg-[#FF6B35] hover:bg-[#E05A28] text-white font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 hover:-translate-y-0.5"
                >
                  <span>Resume Learning</span>
                  <span>➔</span>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* ── 2. ELEVATED HUB NAVIGATION TABS ── */}
        <div className="flex items-center gap-2 mb-8 border-b border-slate-200/80 pb-3 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('expedition')}
            className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'expedition'
                ? 'bg-[#1E3494] text-white shadow-md shadow-blue-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>🎯</span>
            <span>Expedition Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-[#1E3494] text-white shadow-md shadow-blue-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>👤</span>
            <span>My Profile & KYC</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('referrals')}
            className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'referrals'
                ? 'bg-[#1E3494] text-white shadow-md shadow-blue-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>🤝</span>
            <span>Referral Program</span>
            {referralStatus?.is_eligible && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'wallet'
                ? 'bg-[#1E3494] text-white shadow-md shadow-blue-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>💳</span>
            <span>Wallet & Payouts</span>
            {walletLedger && walletLedger.wallet_balance > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-700">
                ₹{walletLedger.wallet_balance}
              </span>
            )}
          </button>
        </div>

        {/* ═══════════════════════════════════════════════
            TAB 1: EXPEDITION OVERVIEW
        ═══════════════════════════════════════════════ */}
        {activeTab === 'expedition' && (
          <div className="space-y-8 animate-fade-in">
            {/* Daily Study Streak Banner */}
            <section 
              className="bg-gradient-to-br from-[#101C3D] via-[#15234A] to-[#1E3494] rounded-3xl text-white p-6 sm:p-8 shadow-xl relative overflow-hidden"
            >
              <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-15 pointer-events-none flex items-center justify-end pr-8">
                <span className="text-9xl animate-flame-flicker select-none">🔥</span>
              </div>

              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="flex items-center gap-5">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-orange-500 via-amber-400 to-yellow-300 flex items-center justify-center text-3xl sm:text-4xl shadow-2xl shadow-orange-500/40 shrink-0 animate-flame-flicker">
                    🔥
                  </div>
                  <div>
                    <div className="text-[11px] font-mono font-extrabold uppercase tracking-widest text-amber-300/90 mb-1 flex items-center gap-2">
                      <span>STUDY STREAK ENGINE</span>
                      <span>•</span>
                      <span>LONGEST: {streak?.longest_streak || 0} DAYS</span>
                    </div>
                    <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight flex items-baseline gap-2">
                      <span>{streak?.current_streak || 0}</span>
                      <span className="text-base sm:text-lg font-bold font-sans text-slate-300">Days Active</span>
                    </div>
                    <p className="text-xs text-slate-300/80 mt-1">
                      {streak?.current_streak && streak.current_streak > 0 
                        ? '🔥 You are on fire! Complete at least one unit daily to maintain streak multiplier.' 
                        : 'Begin mastering units today to ignite your candidate study streak.'}
                    </p>
                  </div>
                </div>

                {/* 7-Day History Cadence Dots */}
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/10 shrink-0">
                  <div className="text-[10px] font-mono font-bold tracking-wider uppercase text-slate-300 mb-2.5 text-center">
                    LAST 7 DAYS ACTIVITY
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3">
                    {(streak?.weekly_activity || []).map((day, idx) => (
                      <div key={idx} className="flex flex-col items-center gap-1.5">
                        <span className="text-[10px] font-mono text-slate-400 uppercase font-semibold">
                          {day.day}
                        </span>
                        <div 
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-xs font-bold transition-all ${
                            day.isActive 
                              ? 'bg-gradient-to-tr from-orange-500 to-amber-400 text-white shadow-md shadow-orange-500/30 ring-2 ring-orange-300/50' 
                              : 'bg-white/5 border border-white/10 text-slate-400'
                          }`}
                          title={`${day.date}: ${day.isActive ? 'Active Study Recorded' : 'Inactive'}`}
                        >
                          {day.isActive ? '🔥' : '·'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Metrics Tiles */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white/90 p-5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-xl font-bold">
                  ⏱️
                </div>
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">TOTAL TIME</div>
                  <div className="text-xl font-extrabold font-mono text-slate-900">{metrics?.total_learning_hours || '0'}h</div>
                </div>
              </div>

              <div className="bg-white/90 p-5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-xl font-bold">
                  🎯
                </div>
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">NODES MASTERED</div>
                  <div className="text-xl font-extrabold font-mono text-slate-900">{metrics?.total_nodes_mastered || 0}</div>
                </div>
              </div>

              <div className="bg-white/90 p-5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center text-xl font-bold">
                  ⚡
                </div>
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">ACCRUED SCORE</div>
                  <div className="text-xl font-extrabold font-mono text-amber-600">+{student?.total_xp || 0} XP</div>
                </div>
              </div>

              <div className="bg-white/90 p-5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-xl font-bold">
                  📜
                </div>
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">CREDENTIALS</div>
                  <div className="text-xl font-extrabold font-mono text-slate-900">{completedCourses.length} Issued</div>
                </div>
              </div>
            </section>

            {/* Active Enrolled Courses */}
            <section className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <span>📚 In-Progress Cohorts ({activeCourses.length})</span>
              </h2>

              {activeCourses.length === 0 ? (
                <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center">
                  <p className="text-sm text-slate-500 mb-3">You are not actively enrolled in any courses right now.</p>
                  <Link href="/courses" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs">
                    Browse Courses →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {activeCourses.map((item) => (
                    <div key={item.enrollment_id} className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-3">
                          <span className="px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold bg-blue-50 text-blue-700">
                            {item.course?.category || 'Professional Track'}
                          </span>
                          <span className="font-mono font-bold text-emerald-600">{item.progress}% Mastered</span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mb-1">{item.course?.title}</h3>
                        <p className="text-xs text-slate-500 mb-4">Tutor: {item.course?.tutor_name}</p>

                        {/* Progress Bar */}
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden mb-4">
                          <div className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 rounded-full" style={{ width: `${item.progress}%` }} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                        <span className="text-xs text-slate-400 font-mono">{item.completedNodes} of {item.totalNodes} Nodes</span>
                        <Link href={`/learn/${item.course._id}`} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs">
                          Continue Learning →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Completed Courses & Certificates */}
            <section className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <span>🏆 Mastered Courses & Certifications ({completedCourses.length})</span>
              </h2>

              {completedCourses.length === 0 ? (
                <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center">
                  <p className="text-sm text-slate-500">No courses completed yet. Keep learning to reach your first Course Summit!</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {completedCourses.map((item) => (
                    <div key={item.enrollment_id} className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-3">
                          <span className="px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold bg-emerald-50 text-emerald-700">
                            100% Mastered ✓
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {item.completed_at ? new Date(item.completed_at).toLocaleDateString() : 'Verified'}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mb-1">{item.course?.title}</h3>
                        <p className="text-xs text-slate-500 mb-4">Tutor: {item.course?.tutor_name}</p>

                        {item.certificate && (
                          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 mb-4 flex items-center justify-between text-xs">
                            <span className="font-mono font-bold text-blue-700">{item.certificate.credential_id}</span>
                            <button
                              type="button"
                              onClick={() => copyCredential(item.certificate!.credential_id)}
                              className="text-slate-500 hover:text-slate-900 font-bold text-[10px]"
                            >
                              {copiedId === item.certificate.credential_id ? '✓ Copied' : 'Copy'}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                        <Link href={`/learn/${item.course._id}`} className="text-xs font-bold text-slate-600 hover:text-slate-900">
                          Review Lessons →
                        </Link>
                        {item.certificate && (
                          <button
                            type="button"
                            onClick={() => setSelectedCert({
                              credential_id: item.certificate!.credential_id,
                              course_title: item.course.title,
                              student_name: student?.name || 'Verified Candidate',
                              issued_at: item.certificate!.issued_at || new Date().toISOString()
                            })}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                          >
                            View Certificate 📜
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ═══════════════════════════════════════════════
            TAB 2: MY PROFILE & KYC DETAILS
        ═══════════════════════════════════════════════ */}
        {activeTab === 'profile' && (
          <div className="space-y-8 animate-fade-in">
            {profileSuccessMsg && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 font-semibold text-xs flex items-center gap-2">
                <span>✓</span>
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            {/* Profile Overview & Photo Card */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm">
              <h2 className="text-xl font-extrabold text-slate-900 mb-6 flex items-center gap-2">
                <span>👤 Candidate Profile & Avatar</span>
              </h2>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pb-6 border-b border-slate-100">
                <div className="relative group shrink-0">
                  <div className="w-24 h-24 rounded-3xl bg-slate-100 border-2 border-blue-500 overflow-hidden shadow-md flex items-center justify-center">
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (student as any)?.avatar_url ? (
                      <img src={(student as any).avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl font-extrabold text-blue-600">
                        {student?.name?.slice(0, 2).toUpperCase() || 'ST'}
                      </span>
                    )}
                  </div>

                  <label className="absolute -bottom-2 -right-2 px-2.5 py-1 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-md cursor-pointer transition-transform hover:scale-105">
                    <span>📷 {isUploadingAvatar ? 'Saving...' : 'Upload'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                  </label>
                </div>

                <div className="flex-1 text-center sm:text-left">
                  <h3 className="text-lg font-bold text-slate-900">{student?.name}</h3>
                  <p className="text-xs text-slate-500">{student?.email}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      Role: Student / Candidate
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                      kycStatus?.is_kyc_completed 
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                      {kycStatus?.is_kyc_completed ? 'KYC Verified ✓' : 'KYC Form Incomplete'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Editable Name & Phone Form */}
              <form onSubmit={handleSaveProfile} className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Legal Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 pt-2">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                  >
                    {isSavingProfile ? 'Saving...' : 'Save Profile Changes'}
                  </button>
                </div>
              </form>
            </div>

            {/* Submitted KYC Answers Card */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    📋 Verified KYC Onboarding Details
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Answers provided during cohort onboarding verification.
                  </p>
                </div>
                {kycStatus?.kyc_completed_at && (
                  <span className="text-[11px] font-mono text-slate-400">
                    Completed: {new Date(kycStatus.kyc_completed_at).toLocaleDateString()}
                  </span>
                )}
              </div>

              {kycFormData?.fields && kycFormData.fields.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {kycFormData.fields.map((field) => {
                    const ans = kycFormData.submitted_answers?.[field.field_name];
                    return (
                      <div key={field._id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                        <div className="text-[10px] font-mono uppercase font-bold text-slate-400 mb-1">
                          {field.field_label}
                        </div>
                        <div className="text-xs font-bold text-slate-800 break-words">
                          {ans ? (
                            String(ans).startsWith('http') || String(ans).startsWith('/api/') ? (
                              <a href={String(ans)} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                📎 View Attached Document
                              </a>
                            ) : (
                              String(ans)
                            )
                          ) : (
                            <span className="text-slate-400 font-normal italic">Not provided</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">No custom KYC questionnaire configured by admin.</p>
              )}
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════
            TAB 3: REFERRAL PARTNER PROGRAM
        ═══════════════════════════════════════════════ */}
        {activeTab === 'referrals' && (
          <div className="space-y-8 animate-fade-in">
            {/* Referral Status Banner */}
            <div className="bg-gradient-to-br from-[#0F1E3D] via-[#162955] to-[#1E3494] rounded-3xl text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
              <div className="relative z-10 max-w-2xl">
                <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase bg-amber-400/20 text-amber-300 border border-amber-400/30 mb-3 inline-block">
                  REFERRAL PARTNER PROGRAM
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
                  Share & Earn with After Commerce
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Give your network a <strong className="text-white">{referralStatus?.discount_percentage || 10}% discount</strong> on any course, and earn <strong className="text-emerald-400">{referralStatus?.commission_percentage || 15}% cash commission</strong> directly deposited into your wallet on every successful enrollment!
                </p>
              </div>
            </div>

            {/* Eligibility & Code Card */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm">
              {referralStatus?.is_eligible ? (
                /* UNLOCKED & ACTIVE */
                <div className="space-y-6">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-xs font-mono font-bold text-emerald-600 uppercase tracking-wider">
                      Referral Code Active & Unlocked
                    </span>
                  </div>

                  {/* Referral Code Display */}
                  <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-slate-400 font-bold mb-1">
                        YOUR PERSONAL REFERRAL CODE
                      </div>
                      <div className="text-2xl sm:text-3xl font-black font-mono tracking-wider text-[#1E3494]">
                        {referralStatus.referral_code}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={copyReferralCode}
                        className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{copiedReferralCode ? '✓ Copied!' : 'Copy Code'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={copyReferralLink}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>🔗 Share Link</span>
                      </button>
                    </div>
                  </div>

                  {/* Customize Code */}
                  <form onSubmit={handleSaveCustomCode} className="p-5 rounded-2xl bg-slate-50/60 border border-slate-200/80">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Customize Your Vanity Code
                    </label>
                    <p className="text-[11px] text-slate-400 mb-3">
                      Create a personalized code for your audience (e.g. YOURNAME2026).
                    </p>
                    <div className="flex items-center gap-3 max-w-md">
                      <input
                        type="text"
                        value={customCodeInput}
                        onChange={(e) => setCustomCodeInput(e.target.value.toUpperCase())}
                        placeholder="ENTER-CUSTOM-CODE"
                        className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 font-mono font-bold text-xs uppercase focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isSavingCustomCode}
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                      >
                        {isSavingCustomCode ? 'Saving...' : 'Update'}
                      </button>
                    </div>
                    {customCodeMsg && (
                      <p className={`text-[11px] font-semibold mt-2 ${customCodeMsg.error ? 'text-red-500' : 'text-emerald-600'}`}>
                        {customCodeMsg.text}
                      </p>
                    )}
                  </form>
                </div>
              ) : !referralStatus?.has_completed_course ? (
                /* LOCKED: COURSE NOT COMPLETED */
                <div className="text-center py-8">
                  <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center text-3xl mx-auto mb-3">
                    🔒
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Referral Partner Code Locked
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                    Under cohort guidelines, referral codes are accessible only to certified students who have completed at least one course. Complete your current course to unlock your code!
                  </p>
                </div>
              ) : (
                /* LOCKED: UNLOCK COUNTDOWN IN PROGRESS */
                <div className="text-center py-8">
                  <div className="w-16 h-16 rounded-2xl bg-blue-500/10 text-blue-600 flex items-center justify-center text-3xl mx-auto mb-3">
                    ⏳
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Referral Code Unlocking Soon
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                    Course completed on {referralStatus.completion_date ? new Date(referralStatus.completion_date).toLocaleDateString() : 'recently'}. Per admin setting, your referral code unlocks {referralStatus.unlock_months} month(s) after completion on <strong className="text-slate-800">{referralStatus.unlock_date ? new Date(referralStatus.unlock_date).toLocaleDateString() : 'schedule'}</strong>.
                  </p>
                </div>
              )}
            </div>

            {/* Referral Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-2xl font-bold">
                  👥
                </div>
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase text-slate-400">TOTAL REFERRALS</div>
                  <div className="text-2xl font-extrabold font-mono text-slate-900">{referralStatus?.total_referrals || 0} Students</div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl font-bold">
                  💰
                </div>
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase text-slate-400">TOTAL EARNINGS</div>
                  <div className="text-2xl font-extrabold font-mono text-emerald-600">₹{referralStatus?.total_earnings || 0}</div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center text-2xl font-bold">
                  💳
                </div>
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase text-slate-400">WALLET BALANCE</div>
                  <div className="text-2xl font-extrabold font-mono text-purple-600">₹{walletLedger?.wallet_balance || 0}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════
            TAB 4: WALLET & PAYOUTS
        ═══════════════════════════════════════════════ */}
        {activeTab === 'wallet' && (
          <div className="space-y-8 animate-fade-in">
            {/* Wallet Balance Hero Banner */}
            <div className="bg-gradient-to-br from-[#0F1E3D] via-[#162955] to-[#1E3494] rounded-3xl text-white p-6 sm:p-8 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase text-slate-300 mb-1">
                  AVAILABLE WALLET BALANCE
                </div>
                <div className="text-4xl sm:text-5xl font-black font-mono text-emerald-400">
                  ₹{walletLedger?.wallet_balance || 0}
                </div>
                <div className="mt-2 text-xs text-slate-300 flex items-center gap-4 font-mono">
                  <span>Total Withdrawn: ₹{walletLedger?.total_withdrawn || 0}</span>
                  <span>•</span>
                  <span>Pending: ₹{walletLedger?.pending_withdrawal || 0}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setWithdrawError(null);
                  setShowWithdrawModal(true);
                }}
                disabled={(walletLedger?.wallet_balance || 0) < (referralStatus?.minimum_withdrawal || 500)}
                className="px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-sm shadow-lg shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Request Payout / Withdrawal →
              </button>
            </div>

            {/* Payout Requests History with Screenshot Proof Viewer */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm">
              <h2 className="text-xl font-extrabold text-slate-900 mb-4 flex items-center gap-2">
                <span>💸 Withdrawal Requests ({walletLedger?.withdrawals?.length || 0})</span>
              </h2>

              {!walletLedger?.withdrawals || walletLedger.withdrawals.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 italic">No withdrawal requests submitted yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 font-mono text-slate-400 uppercase text-[10px]">
                        <th className="pb-3">DATE</th>
                        <th className="pb-3">AMOUNT</th>
                        <th className="pb-3">METHOD</th>
                        <th className="pb-3">PAYOUT DETAILS</th>
                        <th className="pb-3">STATUS</th>
                        <th className="pb-3">PROOF / RECEIPT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {walletLedger.withdrawals.map((w) => (
                        <tr key={w._id} className="hover:bg-slate-50/60">
                          <td className="py-3 font-mono text-slate-500">
                            {new Date(w.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 font-bold font-mono text-slate-900">
                            ₹{w.amount}
                          </td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-[10px] font-bold text-slate-700">
                              {w.payout_method}
                            </span>
                          </td>
                          <td className="py-3 text-slate-700 max-w-xs truncate">
                            {w.payout_details}
                          </td>
                          <td className="py-3">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                              w.status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : w.status === 'REJECTED'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}>
                              {w.status}
                            </span>
                          </td>
                          <td className="py-3">
                            {w.payment_proof_url ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setViewingProofUrl(w.payment_proof_url || null);
                                  setViewingProofDetails(w);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px] border border-blue-200 transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <span>👁️ View Screenshot (SS)</span>
                              </button>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">
                                {w.status === 'PAID' ? 'No SS attached' : 'Pending payment'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Wallet Transaction Ledger */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm">
              <h2 className="text-xl font-extrabold text-slate-900 mb-4 flex items-center gap-2">
                <span>📑 Wallet Transactions Ledger</span>
              </h2>

              {!walletLedger?.transactions || walletLedger.transactions.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 italic">No ledger activity recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 font-mono text-slate-400 uppercase text-[10px]">
                        <th className="pb-3">DATE</th>
                        <th className="pb-3">TYPE</th>
                        <th className="pb-3">DESCRIPTION</th>
                        <th className="pb-3 text-right">AMOUNT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {walletLedger.transactions.map((tx) => (
                        <tr key={tx._id} className="hover:bg-slate-50/60">
                          <td className="py-3 font-mono text-slate-500">
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                              tx.transaction_type === 'CREDIT'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}>
                              {tx.transaction_type}
                            </span>
                          </td>
                          <td className="py-3 text-slate-800">{tx.description}</td>
                          <td className={`py-3 text-right font-mono font-extrabold ${
                            tx.amount > 0 ? 'text-emerald-600' : 'text-slate-800'
                          }`}>
                            {tx.amount > 0 ? `+₹${tx.amount}` : `₹${tx.amount}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* ── 3. WITHDRAWAL REQUEST MODAL ── */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 relative animate-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={() => setShowWithdrawModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1 rounded-full cursor-pointer"
            >
              ✕
            </button>

            <h3 className="text-xl font-extrabold text-slate-900 mb-1">
              Request Wallet Withdrawal
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              Available balance: <strong className="text-emerald-600 font-mono">₹{walletLedger?.wallet_balance || 0}</strong> (Min: ₹{referralStatus?.minimum_withdrawal || 500})
            </p>

            {withdrawError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-semibold">
                ⚠️ {withdrawError}
              </div>
            )}

            <form onSubmit={handleSubmitWithdrawal} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Withdrawal Amount (₹)</label>
                <input
                  type="number"
                  required
                  min={referralStatus?.minimum_withdrawal || 500}
                  max={walletLedger?.wallet_balance || 0}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder={`Min ₹${referralStatus?.minimum_withdrawal || 500}`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payout Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWithdrawMethod('UPI')}
                    className={`py-2 px-3 rounded-xl font-bold text-xs border transition-all cursor-pointer ${
                      withdrawMethod === 'UPI'
                        ? 'bg-blue-50 border-blue-500 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    UPI ID
                  </button>
                  <button
                    type="button"
                    onClick={() => setWithdrawMethod('BANK_TRANSFER')}
                    className={`py-2 px-3 rounded-xl font-bold text-xs border transition-all cursor-pointer ${
                      withdrawMethod === 'BANK_TRANSFER'
                        ? 'bg-blue-50 border-blue-500 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Bank Transfer
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {withdrawMethod === 'UPI' ? 'UPI ID (e.g. yourname@okhdfcbank)' : 'Bank Details (A/C No, IFSC, Holder Name)'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={withdrawDetails}
                  onChange={(e) => setWithdrawDetails(e.target.value)}
                  placeholder={withdrawMethod === 'UPI' ? 'name@upi' : 'Account: 123456789\nIFSC: HDFC0001234\nName: Your Name'}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none font-mono"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmittingWithdraw}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingWithdraw ? 'Submitting Request...' : 'Confirm & Request Payout →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── 4. ADMIN PAYMENT PROOF SCREENSHOT VIEWER MODAL ── */}
      {viewingProofUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-200 relative animate-in zoom-in-95 duration-200 text-center">
            <button
              type="button"
              onClick={() => {
                setViewingProofUrl(null);
                setViewingProofDetails(null);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1 rounded-full cursor-pointer"
            >
              ✕
            </button>

            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase mb-2 inline-block">
              VERIFIED PAYMENT RECEIPT
            </span>

            <h3 className="text-xl font-extrabold text-slate-900 mb-1">
              Admin Payout Screenshot Proof
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Payout of ₹{viewingProofDetails?.amount} via {viewingProofDetails?.payout_method}
            </p>

            {/* Screenshot Display */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-slate-100 max-h-96 flex items-center justify-center mb-4">
              <img
                src={viewingProofUrl}
                alt="Payment proof screenshot"
                className="max-h-96 w-auto object-contain"
              />
            </div>

            {viewingProofDetails?.admin_transaction_id && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 mb-4 text-left">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">UTR / TRANSACTION ID</span>
                <span className="font-bold text-slate-900">{viewingProofDetails.admin_transaction_id}</span>
              </div>
            )}

            <div className="flex items-center justify-center gap-3">
              <a
                href={viewingProofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all"
              >
                Open Full Size Screenshot ↗
              </a>
              <button
                type="button"
                onClick={() => {
                  setViewingProofUrl(null);
                  setViewingProofDetails(null);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 5. OFFICIAL DIGITAL CERTIFICATE PREVIEW MODAL ── */}
      {selectedCert && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl p-6 sm:p-10 max-w-2xl w-full shadow-2xl border-4 border-amber-500/20 text-center relative animate-in zoom-in-95 duration-300">
            <button
              type="button"
              onClick={() => setSelectedCert(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1.5 rounded-full transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-white flex items-center justify-center text-3xl mx-auto mb-3 shadow-lg shadow-amber-500/30 animate-pulse-glow">
              🏆
            </div>

            <span className="text-[11px] font-mono font-bold tracking-widest uppercase text-amber-600 block mb-1">
              AFTER COMMERCE • VERIFIED CREDENTIAL
            </span>

            <h2 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 tracking-tight">
              Certificate of Course Mastery
            </h2>

            <p className="text-xs text-slate-500 mt-2">
              This digital credential certifies that
            </p>

            <h3 className="text-xl sm:text-2xl font-extrabold text-[#1E3494] mt-2 mb-2 underline decoration-amber-400 decoration-2 underline-offset-4">
              {selectedCert.student_name}
            </h3>

            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              has successfully completed all lessons, assignments, and curriculum requirements in
            </p>

            <div className="my-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 inline-block max-w-lg">
              <h4 className="text-base font-extrabold text-slate-900">
                {selectedCert.course_title}
              </h4>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500 font-mono pt-2 border-t border-slate-100">
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">CREDENTIAL ID</span>
                <span className="font-bold text-slate-800">{selectedCert.credential_id}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">ISSUE DATE</span>
                <span className="font-bold text-slate-800">
                  {new Date(selectedCert.issued_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">STATUS</span>
                <span className="font-bold text-emerald-600">Tamper-Proof & Active ✓</span>
              </div>
            </div>

            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-6 py-2.5 rounded-xl bg-[#1E3494] hover:bg-[#2B4788] text-white font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer hover:scale-105 active:scale-95"
              >
                <span>Print Certificate</span>
                <span>🖨️</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedCert(null)}
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default function CandidateDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-slate-800">
          <MascotLoader
            variant="loading"
            size="md"
            title="Loading Your Candidate Hub"
            subtitle="Synchronizing learning streak, KYC credentials, referrals, and student wallet."
            showBadge={true}
          />
        </div>
      }
    >
      <CandidateDashboardContent />
    </Suspense>
  );
}

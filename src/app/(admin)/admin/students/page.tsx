'use client';

import React, { useEffect, useState } from 'react';
import {
  getStudentsList,
  getAdminStudentProfile,
  revokeAdminStudent,
  deleteAdminStudent,
  encodeQuery,
} from '@/services/adminApi';
import { useCharacterStore } from '@/store/characterStore';

interface StudentRecord {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
  role?: string;
  is_blocked?: boolean;
  is_kyc_completed?: boolean;
  kyc_completed_at?: string | null;
  wallet_balance?: number;
  referral_code?: string;
  createdAt?: string;
}

interface StudentProfileDetail {
  student: StudentRecord;
  kyc_answers: Array<{
    _id: string;
    field_id?: {
      _id: string;
      label: string;
      input_type: string;
      order_index?: number;
    } | null;
    value: string;
    verification_status?: string;
    updatedAt?: string;
  }>;
  enrollments: Array<{
    _id: string;
    course: {
      _id: string;
      title: string;
      slug?: string;
    };
    status: string;
    completedNodes: number;
    totalNodes: number;
    progress: number;
    enrolled_at?: string;
    completed_at?: string | null;
  }>;
}

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [kycFilter, setKycFilter] = useState<'all' | 'verified' | 'pending'>('all');

  // Student Profile Modal/Drawer State
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [profileDetail, setProfileDetail] = useState<StudentProfileDetail | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);

  // Revoke & Delete Confirmation State
  const [pendingAction, setPendingAction] = useState<{
    type: 'revoke' | 'delete';
    student: StudentRecord;
  } | null>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const { setEmotion, speak } = useCharacterStore();

  const fetchStudents = async (searchVal = '') => {
    try {
      setIsLoading(true);
      const filterParams: Record<string, unknown> = {
        page: 1,
        limit: 100,
        role: 'student',
      };
      if (searchVal.trim()) {
        filterParams.search = searchVal.trim();
      }
      const encoded = encodeQuery(filterParams);
      const res = await getStudentsList(`?q=${encoded}`);
      if (res.success && Array.isArray(res.data)) {
        setStudents(res.data.filter((u) => u.role === 'student'));
      }
    } catch (err) {
      console.error('Failed to load students:', err);
      speak('Failed to retrieve student directory.', 4000);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleOpenProfile = async (studentId: string) => {
    try {
      setSelectedStudentId(studentId);
      setProfileDetail(null);
      setIsLoadingProfile(true);
      const res = await getAdminStudentProfile(studentId);
      if (res.success && res.data) {
        setProfileDetail(res.data);
      }
    } catch (err) {
      console.error('Failed to load student profile:', err);
      speak('Failed to load student profile details.', 4000);
    } finally {
      setIsLoadingProfile(false);
    }
  };

  const executePendingAction = async () => {
    if (!pendingAction) return;
    const { type, student } = pendingAction;
    try {
      setIsProcessingAction(true);
      setEmotion('thinking');
      if (type === 'revoke') {
        const nextBlocked = !student.is_blocked;
        const res = await revokeAdminStudent(student._id, nextBlocked);
        if (res.success) {
          setStudents((prev) =>
            prev.map((s) => (s._id === student._id ? { ...s, is_blocked: nextBlocked } : s))
          );
          if (profileDetail?.student._id === student._id) {
            setProfileDetail({
              ...profileDetail,
              student: { ...profileDetail.student, is_blocked: nextBlocked },
            });
          }
          setEmotion('celebrating');
          speak(res.message || (nextBlocked ? 'Candidate access revoked.' : 'Candidate access restored.'), 4000);
        }
      } else if (type === 'delete') {
        const res = await deleteAdminStudent(student._id);
        if (res.success) {
          setStudents((prev) => prev.filter((s) => s._id !== student._id));
          if (selectedStudentId === student._id) {
            setSelectedStudentId(null);
            setProfileDetail(null);
          }
          setEmotion('celebrating');
          speak(res.message || 'Candidate and all associated records deleted.', 4500);
        }
      }
      setPendingAction(null);
    } catch (err: any) {
      console.error('Student action failed:', err);
      speak(err.response?.data?.message || 'Action failed. Please try again.', 4000);
    } finally {
      setIsProcessingAction(false);
    }
  };

  const filteredStudents = students.filter((s) => {
    if (kycFilter === 'verified') return Boolean(s.is_kyc_completed);
    if (kycFilter === 'pending') return !s.is_kyc_completed;
    return true;
  });

  const totalCount = students.length;
  const verifiedCount = students.filter((s) => s.is_kyc_completed).length;
  const pendingCount = totalCount - verifiedCount;

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Page Header */}
      <div className="page-header animate-header">
        <div className="header-content">
          <div className="page-label-wrap">
            <span className="page-label-root">Directory</span>
            <span className="page-label-sep">›</span>
            <span className="page-label-current">Students</span>
          </div>
          <h1 className="page-title text-[var(--color-text-primary)] font-bold tracking-tight">
            Student Candidates &amp; Profiles
          </h1>
          <p className="page-subtitle text-slate-500 mt-1">
            Inspect registered learners, verified KYC identity submissions, profile photos, and course progression.
          </p>
        </div>
      </div>

      {/* Metrics Row (Matches Staff & Affiliate Modules) */}
      <div className="metrics-grid animate-card-enter">
        <div className="metric-card glass-card">
          <div className="metric-icon" style={{ background: 'rgba(99, 102, 241, 0.1)', color: 'var(--color-accent)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div>
            <div className="metric-value">{totalCount}</div>
            <div className="metric-label">Total Students</div>
          </div>
        </div>

        <div className="metric-card glass-card">
          <div className="metric-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'rgb(52, 211, 153)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div>
            <div className="metric-value">{verifiedCount}</div>
            <div className="metric-label">KYC Verified</div>
          </div>
        </div>

        <div className="metric-card glass-card">
          <div className="metric-icon" style={{ background: 'rgba(245, 158, 11, 0.1)', color: 'rgb(251, 191, 36)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div>
            <div className="metric-value">{pendingCount}</div>
            <div className="metric-label">Pending KYC</div>
          </div>
        </div>
      </div>

      {/* Main Glass Data Table (Matches Staff & Other Admin Modules) */}
      <div className="glass-card animate-card-enter">
        {/* Search & Filter Toolbar */}
        <div className="table-toolbar flex flex-wrap items-center justify-between gap-4">
          <div className="search-box">
            <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') fetchStudents(searchQuery);
              }}
              className="glass-input search-input"
              placeholder="Search students by name, email, or phone..."
            />
          </div>

          <div className="flex items-center gap-2">
            {(['all', 'verified', 'pending'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setKycFilter(tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                  kycFilter === tab
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white/5 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-[var(--glass-border-light)]'
                }`}
              >
                {tab === 'all' ? `All (${totalCount})` : tab === 'verified' ? `Verified (${verifiedCount})` : `Pending (${pendingCount})`}
              </button>
            ))}
          </div>
        </div>

        {/* Table View */}
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              No students found matching your filter.
            </div>
          ) : (
            <table className="glass-table">
              <thead>
                <tr className="select-none">
                  <th className="px-6 py-4">Student</th>
                  <th className="px-6 py-4">Email Address</th>
                  <th className="px-6 py-4">Phone</th>
                  <th className="px-6 py-4">KYC Status</th>
                  <th className="px-6 py-4">Access</th>
                  <th className="px-6 py-4">Wallet</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--glass-border-light)] text-sm">
                {filteredStudents.map((stu) => (
                  <tr
                    key={stu._id}
                    onClick={() => handleOpenProfile(stu._id)}
                    className="transition-colors cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="user-cell">
                        <div className="avatar select-none overflow-hidden">
                          {stu.avatar_url ? (
                            <img
                              src={stu.avatar_url}
                              alt={stu.name || 'Student'}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (stu.name || 'S').charAt(0).toUpperCase()
                          )}
                        </div>
                        <span className="font-semibold text-[var(--color-text-primary)]">
                          {stu.name || 'Unnamed Candidate'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[var(--color-text-muted)]">
                      {stu.email || '—'}
                    </td>
                    <td className="px-6 py-4 text-[var(--color-text-muted)]">
                      {stu.phone || '—'}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`glass-badge ${stu.is_kyc_completed ? 'glass-badge--active' : 'glass-badge--inactive'}`}>
                        {stu.is_kyc_completed ? 'Verified' : 'Pending'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`glass-badge ${stu.is_blocked ? 'glass-badge--inactive' : 'glass-badge--active'}`}>
                        {stu.is_blocked ? 'Revoked' : 'Active'}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold text-[var(--color-text-primary)]">
                      ₹{(stu.wallet_balance || 0).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenProfile(stu._id);
                        }}
                        className="action-btn action-edit"
                        title="View student profile"
                      >
                        Profile
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingAction({ type: 'revoke', student: stu });
                        }}
                        className="action-btn action-edit"
                        title={stu.is_blocked ? 'Restore access' : 'Revoke access'}
                      >
                        {stu.is_blocked ? 'Restore' : 'Revoke'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingAction({ type: 'delete', student: stu });
                        }}
                        className="action-btn action-delete"
                        title="Delete student & all data"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Student Full Profile Drawer / Modal */}
      {selectedStudentId && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedStudentId(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8 animate-card-enter"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#0F172A] via-[#172554] to-[#0F172A] px-6 py-5 flex items-center justify-between border-b border-slate-800">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-blue-300 font-bold">
                  Candidate Academic Record
                </span>
                <h2 className="text-lg font-bold text-white mt-0.5">
                  Student Profile &amp; KYC Verification
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {isLoadingProfile || !profileDetail ? (
              <div className="p-12 text-center text-sm text-slate-400">
                Loading student profile...
              </div>
            ) : (
              <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
                {/* Identity Summary Card */}
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-extrabold text-2xl flex items-center justify-center overflow-hidden shrink-0 border-2 border-white dark:border-slate-700 shadow-md">
                    {profileDetail.student.avatar_url ? (
                      <img
                        src={profileDetail.student.avatar_url}
                        alt={profileDetail.student.name || 'Student'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (profileDetail.student.name || 'S').slice(0, 2).toUpperCase()
                    )}
                  </div>

                  <div className="flex-1 min-w-0 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                        {profileDetail.student.name || 'Unnamed Candidate'}
                      </h3>
                      {profileDetail.student.is_kyc_completed ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                          ✓ KYC VERIFIED
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                          KYC PENDING
                        </span>
                      )}
                      {profileDetail.student.is_blocked && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-500/15 text-red-500 border border-red-500/30">
                          ACCESS REVOKED
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingAction({ type: 'revoke', student: profileDetail.student })}
                        className={`px-3 py-1.5 rounded-lg font-bold text-xs border transition-all cursor-pointer ${
                          profileDetail.student.is_blocked
                            ? 'bg-emerald-500/10 hover:bg-emerald-600 text-emerald-600 hover:text-white border-emerald-500/30'
                            : 'bg-amber-500/10 hover:bg-amber-600 text-amber-600 hover:text-white border-amber-500/30'
                        }`}
                      >
                        {profileDetail.student.is_blocked ? 'Restore Candidate Access' : 'Revoke Candidate Access'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAction({ type: 'delete', student: profileDetail.student })}
                        className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-600 text-red-600 hover:text-white font-bold text-xs border border-red-500/30 transition-all cursor-pointer"
                      >
                        Delete Candidate &amp; All Data
                      </button>
                    </div>

                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <div>
                        <span className="text-slate-400 font-mono">Email: </span>
                        <span className="font-semibold">{profileDetail.student.email || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-mono">Phone: </span>
                        <span className="font-semibold">{profileDetail.student.phone || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-mono">Referral Code: </span>
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                          {profileDetail.student.referral_code || 'Not generated'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-mono">Wallet Balance: </span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          ₹{(profileDetail.student.wallet_balance || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* KYC Submitted Details */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Submitted KYC &amp; Candidate Details
                    </h4>
                    {profileDetail.student.kyc_completed_at && (
                      <span className="text-[11px] font-mono text-slate-400">
                        Submitted: {new Date(profileDetail.student.kyc_completed_at).toLocaleString()}
                      </span>
                    )}
                  </div>

                  {profileDetail.kyc_answers.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-400">
                      No custom KYC form answers submitted yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {profileDetail.kyc_answers.map((ans) => (
                        <div
                          key={ans._id}
                          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800"
                        >
                          <div className="text-[10px] font-mono uppercase font-bold text-slate-400 mb-1">
                            {ans.field_id?.label || 'Field'}
                          </div>
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 break-words">
                            {String(ans.value).startsWith('http') || String(ans.value).startsWith('/api/') ? (
                              <a
                                href={ans.value}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                              >
                                <span>📎 View Uploaded Document</span>
                              </a>
                            ) : (
                              ans.value
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Course Enrollments */}
                <div>
                  <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                    Enrolled Courses ({profileDetail.enrollments.length})
                  </h4>

                  {profileDetail.enrollments.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-400">
                      This student has not enrolled in any courses yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {profileDetail.enrollments.map((enr) => (
                        <div
                          key={enr._id}
                          className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {enr.course.title}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                  enr.status === 'COMPLETED' || enr.progress >= 100
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                }`}
                              >
                                {enr.status === 'COMPLETED' || enr.progress >= 100 ? 'COMPLETED' : 'ACTIVE'}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 mt-1">
                              {enr.completedNodes} / {enr.totalNodes} Units Mastered • Enrolled{' '}
                              {enr.enrolled_at ? new Date(enr.enrolled_at).toLocaleDateString() : '—'}
                            </div>
                          </div>

                          <div className="w-full sm:w-40 shrink-0">
                            <div className="flex items-center justify-between text-[11px] font-mono font-bold mb-1">
                              <span className="text-slate-400">Progress</span>
                              <span className="text-slate-900 dark:text-white">{enr.progress}%</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  enr.progress >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                                }`}
                                style={{ width: `${enr.progress}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Revoke / Delete Confirmation Modal */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isProcessingAction && setPendingAction(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-card-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center text-xl mb-4 ${
                  pendingAction.type === 'delete'
                    ? 'bg-red-500/15 text-red-500'
                    : pendingAction.student.is_blocked
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                {pendingAction.type === 'delete' ? '🗑️' : pendingAction.student.is_blocked ? '🔓' : '⛔'}
              </div>

              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {pendingAction.type === 'delete'
                  ? 'Delete Candidate & All Data?'
                  : pendingAction.student.is_blocked
                  ? 'Restore Candidate Access?'
                  : 'Revoke Candidate Access?'}
              </h3>

              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                {pendingAction.type === 'delete' ? (
                  <>
                    This will permanently delete{' '}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {pendingAction.student.name || pendingAction.student.email}
                    </span>{' '}
                    along with all course enrollments, transactions/orders, KYC records, certificates, attempts, and wallet history. This cannot be undone.
                  </>
                ) : pendingAction.student.is_blocked ? (
                  <>
                    Restore login and course access for{' '}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {pendingAction.student.name || pendingAction.student.email}
                    </span>
                    ?
                  </>
                ) : (
                  <>
                    Revoking access will immediately terminate active sessions and block{' '}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {pendingAction.student.name || pendingAction.student.email}
                    </span>{' '}
                    from logging in or accessing courses.
                  </>
                )}
              </p>

              <div className="mt-6 flex items-center gap-3 w-full">
                <button
                  type="button"
                  disabled={isProcessingAction}
                  onClick={() => setPendingAction(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessingAction}
                  onClick={executePendingAction}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50 ${
                    pendingAction.type === 'delete'
                      ? 'bg-red-600 hover:bg-red-700'
                      : pendingAction.student.is_blocked
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {isProcessingAction
                    ? 'Processing...'
                    : pendingAction.type === 'delete'
                    ? 'Yes, Delete Everything'
                    : pendingAction.student.is_blocked
                    ? 'Yes, Restore Access'
                    : 'Yes, Revoke Access'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

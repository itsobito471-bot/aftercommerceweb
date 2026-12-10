'use client';

import React, { useEffect, useState } from 'react';
import { getAdminTransactions } from '@/services/adminApi';
import { useCharacterStore } from '@/store/characterStore';

interface OrderRecord {
  _id: string;
  user_id?: {
    _id: string;
    name?: string;
    email?: string;
    phone?: string;
    avatar_url?: string;
  } | null;
  course_id?: {
    _id: string;
    title?: string;
    slug?: string;
  } | null;
  amount: number;
  currency?: string;
  status: 'CREATED' | 'PAID' | 'FAILED';
  gateway_order_id: string;
  gateway_payment_id?: string | null;
  payment_method?: string;
  referral_code?: string | null;
  referrer_id?: {
    _id: string;
    name?: string;
    email?: string;
    referral_code?: string;
  } | null;
  discount_amount?: number;
  commission_amount?: number;
  createdAt: string;
}

interface WalletTxnRecord {
  _id: string;
  user_id?: {
    _id: string;
    name?: string;
    email?: string;
  } | null;
  amount: number;
  transaction_type: 'CREDIT' | 'DEBIT' | 'WITHDRAWAL' | 'REFUND';
  description: string;
  createdAt: string;
}

export default function AdminTransactionsPage() {
  const [activeTab, setActiveTab] = useState<'orders' | 'wallet'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [walletTxns, setWalletTxns] = useState<WalletTxnRecord[]>([]);
  const [summary, setSummary] = useState({
    total_orders: 0,
    paid_orders: 0,
    total_revenue: 0,
    total_discounts: 0,
    total_commissions: 0,
    total_wallet_entries: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'CREATED' | 'FAILED'>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  const { speak } = useCharacterStore();

  const fetchTransactions = async () => {
    try {
      setIsLoading(true);
      const res = await getAdminTransactions();
      if (res.success && res.data) {
        setOrders(res.data.orders || []);
        setWalletTxns(res.data.wallet_transactions || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to load transactions:', err);
      speak('Failed to load transaction records.', 4000);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (o.user_id?.name || '').toLowerCase().includes(q) ||
      (o.user_id?.email || '').toLowerCase().includes(q) ||
      (o.course_id?.title || '').toLowerCase().includes(q) ||
      (o.gateway_order_id || '').toLowerCase().includes(q) ||
      (o.gateway_payment_id || '').toLowerCase().includes(q) ||
      (o.referral_code || '').toLowerCase().includes(q)
    );
  });

  const filteredWallet = walletTxns.filter((w) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (w.user_id?.name || '').toLowerCase().includes(q) ||
      (w.user_id?.email || '').toLowerCase().includes(q) ||
      (w.description || '').toLowerCase().includes(q) ||
      (w.transaction_type || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Page Header */}
      <div className="page-header animate-header">
        <div className="header-content">
          <div className="page-label-wrap">
            <span className="page-label-root">Finance</span>
            <span className="page-label-sep">›</span>
            <span className="page-label-current">Transactions</span>
          </div>
          <h1 className="page-title text-[var(--color-text-primary)] font-bold tracking-tight">
            Transactions &amp; Enrollment Ledger
          </h1>
          <p className="page-subtitle text-slate-500 mt-1">
            Track every course enrollment payment, referral discount, commission, and wallet ledger entry.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchTransactions}
          className="action-btn back-btn"
        >
          Refresh Ledger
        </button>
      </div>

      {/* Summary Metrics (Matches Staff & Student Modules) */}
      <div className="metrics-grid animate-card-enter">
        <div className="metric-card glass-card">
          <div className="metric-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'rgb(52, 211, 153)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <div>
            <div className="metric-value">₹{summary.total_revenue.toLocaleString()}</div>
            <div className="metric-label">Total Revenue</div>
          </div>
        </div>

        <div className="metric-card glass-card">
          <div className="metric-icon" style={{ background: 'rgba(99, 102, 241, 0.1)', color: 'var(--color-accent)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div>
            <div className="metric-value">{summary.paid_orders}</div>
            <div className="metric-label">Paid Enrollments</div>
          </div>
        </div>

        <div className="metric-card glass-card">
          <div className="metric-icon" style={{ background: 'rgba(59, 130, 246, 0.1)', color: 'rgb(96, 165, 250)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="5" x2="5" y2="19" />
              <circle cx="6.5" cy="6.5" r="2.5" />
              <circle cx="17.5" cy="17.5" r="2.5" />
            </svg>
          </div>
          <div>
            <div className="metric-value">₹{summary.total_commissions.toLocaleString()}</div>
            <div className="metric-label">Referral Commissions</div>
          </div>
        </div>

        <div className="metric-card glass-card">
          <div className="metric-icon" style={{ background: 'rgba(245, 158, 11, 0.1)', color: 'rgb(251, 191, 36)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
          </div>
          <div>
            <div className="metric-value">{summary.total_wallet_entries}</div>
            <div className="metric-label">Wallet Entries</div>
          </div>
        </div>
      </div>

      {/* Main Glass Data Table */}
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
              className="glass-input search-input"
              placeholder="Search student, course, order ID..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white/5 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-[var(--glass-border-light)]'
              }`}
            >
              Course Enrollments ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'wallet'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white/5 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-[var(--glass-border-light)]'
              }`}
            >
              Wallet Ledger ({walletTxns.length})
            </button>
            {activeTab === 'orders' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="glass-input px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="PAID">PAID</option>
                <option value="CREATED">CREATED</option>
                <option value="FAILED">FAILED</option>
              </select>
            )}
          </div>
        </div>

        {/* Table View */}
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
            </div>
          ) : activeTab === 'orders' ? (
            filteredOrders.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                No course enrollment transactions found.
              </div>
            ) : (
              <table className="glass-table">
                <thead>
                  <tr className="select-none">
                    <th className="px-6 py-4">Order ID</th>
                    <th className="px-6 py-4">Student</th>
                    <th className="px-6 py-4">Course</th>
                    <th className="px-6 py-4">Amount</th>
                    <th className="px-6 py-4">Method</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--glass-border-light)] text-sm">
                  {filteredOrders.map((ord) => (
                    <tr
                      key={ord._id}
                      onClick={() => setSelectedOrder(ord)}
                      className="transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                        {ord.gateway_order_id}
                      </td>
                      <td className="px-6 py-4">
                        <div className="user-cell">
                          <div className="avatar select-none">
                            {(ord.user_id?.name || 'S').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-[var(--color-text-primary)]">
                              {ord.user_id?.name || 'Deleted User'}
                            </div>
                            <div className="text-xs text-[var(--color-text-muted)]">
                              {ord.user_id?.email || '—'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[var(--color-text-muted)] max-w-[220px] truncate">
                        {ord.course_id?.title || 'Course'}
                      </td>
                      <td className="px-6 py-4 font-mono font-semibold text-emerald-500">
                        ₹{(ord.amount || 0).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-[var(--color-text-muted)]">
                        {ord.payment_method || 'CARD'}
                        {ord.referral_code ? ` • ${ord.referral_code}` : ''}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`glass-badge ${ord.status === 'PAID' ? 'glass-badge--active' : 'glass-badge--inactive'}`}>
                          {ord.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-mono text-xs text-[var(--color-text-muted)]">
                        {new Date(ord.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : filteredWallet.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              No wallet or referral ledger entries found.
            </div>
          ) : (
            <table className="glass-table">
              <thead>
                <tr className="select-none">
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--glass-border-light)] text-sm">
                {filteredWallet.map((txn) => (
                  <tr key={txn._id} className="transition-colors">
                    <td className="px-6 py-4">
                      <div className="user-cell">
                        <div className="avatar select-none">
                          {(txn.user_id?.name || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-[var(--color-text-primary)]">
                            {txn.user_id?.name || 'User'}
                          </div>
                          <div className="text-xs text-[var(--color-text-muted)]">
                            {txn.user_id?.email || '—'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`glass-badge ${txn.transaction_type === 'CREDIT' ? 'glass-badge--active' : 'glass-badge--inactive'}`}>
                        {txn.transaction_type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-[var(--color-text-muted)] max-w-md">
                      {txn.description}
                    </td>
                    <td className={`px-6 py-4 font-mono font-semibold ${txn.amount >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                      {txn.amount >= 0 ? `+₹${txn.amount.toLocaleString()}` : `-₹${Math.abs(txn.amount).toLocaleString()}`}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-xs text-[var(--color-text-muted)]">
                      {new Date(txn.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Transaction Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-card-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#0F172A] via-[#172554] to-[#0F172A] px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-blue-300 font-bold">
                  Transaction Receipt
                </span>
                <h3 className="text-base font-bold text-white mt-0.5 font-mono">
                  {selectedOrder.gateway_order_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-200/70 dark:border-slate-800">
                <span className="text-slate-400 font-mono">Student</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {selectedOrder.user_id?.name || '—'} ({selectedOrder.user_id?.email || '—'})
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-200/70 dark:border-slate-800">
                <span className="text-slate-400 font-mono">Course</span>
                <span className="font-bold text-slate-900 dark:text-white text-right">
                  {selectedOrder.course_id?.title || '—'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-200/70 dark:border-slate-800">
                <span className="text-slate-400 font-mono">Amount Paid</span>
                <span className="font-mono font-extrabold text-emerald-500">
                  ₹{(selectedOrder.amount || 0).toLocaleString()} ({selectedOrder.currency || 'INR'})
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-200/70 dark:border-slate-800">
                <span className="text-slate-400 font-mono">Payment ID</span>
                <span className="font-mono text-slate-600 dark:text-slate-300">
                  {selectedOrder.gateway_payment_id || '—'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-200/70 dark:border-slate-800">
                <span className="text-slate-400 font-mono">Method</span>
                <span className="font-mono text-slate-600 dark:text-slate-300">
                  {selectedOrder.payment_method || 'CARD'}
                </span>
              </div>
              {selectedOrder.referral_code && (
                <div className="flex justify-between py-2 border-b border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-400 font-mono">Referral Code / Commission</span>
                  <span className="font-mono text-blue-500 font-bold">
                    {selectedOrder.referral_code} (₹{selectedOrder.commission_amount || 0})
                  </span>
                </div>
              )}
              <div className="flex justify-between py-2">
                <span className="text-slate-400 font-mono">Timestamp</span>
                <span className="font-mono text-slate-500">
                  {new Date(selectedOrder.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

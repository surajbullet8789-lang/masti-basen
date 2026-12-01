// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { api, formatDate } from '../services/api.js';
import { PayoutTransaction } from '../types.js';
import {
  IndianRupee,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Search,
  AlertCircle,
  Smartphone,
  CreditCard,
  TrendingUp,
  Building2,
  Check,
  X,
  Copy,
  ExternalLink,
  ShieldCheck,
  QrCode,
  FileText,
  Trash2,
  Plus
} from 'lucide-react';

export const WithdrawalRequests: React.FC = () => {
  const [requests, setRequests] = useState<(PayoutTransaction & { userName?: string; userEmail?: string; avatarUrl?: string })[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'pending' | 'completed' | 'rejected' | 'bank' | 'upi'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Modal state for approving
  const [approvingItem, setApprovingItem] = useState<(PayoutTransaction & { userName?: string }) | null>(null);
  const [txnRef, setTxnRef] = useState('');
  const [approvalNote, setApprovalNote] = useState('');
  const [processingAction, setProcessingAction] = useState(false);
  
  // State for rejection
  const [rejectingItem, setRejectingItem] = useState<(PayoutTransaction & { userName?: string }) | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // State for single or bulk deletion (in-app modal instead of window.confirm)
  const [deletingItem, setDeletingItem] = useState<(PayoutTransaction & { userName?: string }) | null>(null);
  const [bulkDeleteIds, setBulkDeleteIds] = useState<string[] | null>(null);
  const [bulkDeleteLabel, setBulkDeleteLabel] = useState<string>('');

  // State for full detail modal
  const [selectedReceipt, setSelectedReceipt] = useState<(PayoutTransaction & { userName?: string; userEmail?: string; avatarUrl?: string }) | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; title: string; message: string } | null>(null);

  const showToast = (type: 'success' | 'error', title: string, message: string) => {
    setToast({ type, title, message });
    setTimeout(() => setToast(null), 4000);
  };

  const copyToClipboard = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    showToast('success', 'Copied!', `${label} clipboard par copy ho gaya.`);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const copyAllDetails = (r: PayoutTransaction) => {
    const isBank = r.method === 'bank_transfer' || r.method === 'bank';
    const text = isBank
      ? `[Masti Video Payout]\nAmount: ₹${r.amount.toFixed(2)}\nBeneficiary: ${r.accountHolderName || r.userName || 'Creator'}\nBank Name: ${r.bankName || 'Bank'}\nAccount Number: ${r.accountNumber || 'N/A'}\nIFSC Code: ${r.ifsc || 'N/A'}\nUser ID: ${r.userId}\nRef: ${r.transactionRef}`
      : `[Masti Video Payout]\nAmount: ₹${r.amount.toFixed(2)}\nBeneficiary: ${r.accountHolderName || r.userName || 'Creator'}\nUPI ID: ${r.upiId || r.accountInfo}\nUser ID: ${r.userId}\nRef: ${r.transactionRef}`;
    
    navigator.clipboard.writeText(text);
    showToast('success', 'All Details Copied', 'Saara payment details copy ho gaya hai, direct banking / UPI app me paste karein.');
  };

  const loadRequests = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getPayoutRequests();
      if (res.success && res.data) {
        setRequests(res.data);
      } else if (!silent) {
        showToast('error', 'Failed to fetch', res.error || 'Unable to load withdrawal requests.');
      }
    } catch (err: any) {
      if (!silent) {
        showToast('error', 'Error', err.message || 'Something went wrong.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
    const interval = setInterval(() => {
      loadRequests(true);
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleApprove = async () => {
    if (!approvingItem) return;
    setProcessingAction(true);
    try {
      const ref = txnRef.trim() || 'MB_REF_' + Math.floor(100000000 + Math.random() * 900000000);
      const res = await api.updatePayoutStatus(approvingItem.id, 'completed', ref, approvalNote.trim() || undefined);
      if (res.success && res.data) {
        setRequests(prev => prev.map(r => r.id === approvingItem.id ? { ...r, ...res.data } : r));
        showToast('success', 'Approved & Message Sent', `₹${approvingItem.amount.toFixed(2)} payment approve ho gaya aur Masti Video App user ko turant message bhej diya gaya!`);
        setApprovingItem(null);
        setTxnRef('');
        setApprovalNote('');
      } else {
        showToast('error', 'Approval Failed', res.error || 'Could not approve.');
      }
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    } finally {
      setProcessingAction(false);
    }
  };

  const handleReject = async () => {
    if (!rejectingItem) return;
    setProcessingAction(true);
    try {
      const res = await api.updatePayoutStatus(rejectingItem.id, 'rejected', undefined, rejectReason.trim() || undefined);
      if (res.success && res.data) {
        setRequests(prev => prev.map(r => r.id === rejectingItem.id ? { ...r, ...res.data } : r));
        showToast('success', 'Rejected & Message Sent', `₹${rejectingItem.amount.toFixed(2)} request reject ho gaya aur Masti Video App user ko turant reject message bhej diya gaya!`);
        setRejectingItem(null);
        setRejectReason('');
      } else {
        showToast('error', 'Rejection Failed', res.error || 'Could not reject.');
      }
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    } finally {
      setProcessingAction(false);
    }
  };

  const confirmSingleDelete = async () => {
    if (!deletingItem) return;
    setProcessingAction(true);
    try {
      const res = await api.deletePayoutRequest(deletingItem.id);
      if (res.success) {
        setRequests(prev => prev.filter(r => r.id !== deletingItem.id));
        setSelectedIds(prev => prev.filter(selectedId => selectedId !== deletingItem.id));
        if (selectedReceipt?.id === deletingItem.id) {
          setSelectedReceipt(null);
        }
        setDeletingItem(null);
        showToast('success', 'Deleted', 'Withdrawal request successfully delete ho gayi.');
      } else {
        showToast('error', 'Error', res.error || 'Could not delete.');
      }
    } catch (err: any) {
      showToast('error', 'Error', err.message || 'Could not delete.');
    } finally {
      setProcessingAction(false);
    }
  };

  const confirmBulkDelete = async () => {
    if (!bulkDeleteIds || bulkDeleteIds.length === 0) return;
    setProcessingAction(true);
    try {
      const res = await api.bulkDeletePayoutRequests(bulkDeleteIds);
      if (res.success) {
        const deletedSet = new Set(bulkDeleteIds);
        setRequests(prev => prev.filter(r => !deletedSet.has(r.id)));
        setSelectedIds(prev => prev.filter(id => !deletedSet.has(id)));
        if (selectedReceipt && deletedSet.has(selectedReceipt.id)) {
          setSelectedReceipt(null);
        }
        setBulkDeleteIds(null);
        setBulkDeleteLabel('');
        showToast('success', 'Deleted', `${res.deletedCount ?? bulkDeleteIds.length} withdrawal request(s) successfully delete ho gayi.`);
      } else {
        showToast('error', 'Error', res.error || 'Could not delete selected requests.');
      }
    } catch (err: any) {
      showToast('error', 'Error', err.message || 'Could not delete selected requests.');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleAddExample = async () => {
    setProcessingAction(true);
    try {
      const res = await api.createExamplePayoutRequest();
      if (res.success && res.data) {
        setRequests(prev => [res.data, ...prev]);
        showToast('success', 'Example Added', `Example ID (${res.data.userId}) successfully add ho gayi.`);
      } else {
        showToast('error', 'Error', res.error || 'Could not add example request.');
      }
    } catch (err: any) {
      showToast('error', 'Error', err.message || 'Could not add example request.');
    } finally {
      setProcessingAction(false);
    }
  };

  // Filters and search
  const filteredRequests = requests.filter(r => {
    let matchesFilter = true;
    if (activeFilter === 'pending' || activeFilter === 'completed' || activeFilter === 'rejected') {
      matchesFilter = r.status === activeFilter;
    } else if (activeFilter === 'bank') {
      matchesFilter = r.method === 'bank_transfer' || r.method === 'bank';
    } else if (activeFilter === 'upi') {
      matchesFilter = r.method === 'upi' || r.method === 'paytm';
    }

    const searchLower = searchQuery.toLowerCase().trim();
    if (!searchLower) return matchesFilter;

    const matchesSearch = 
      (r.userName || '').toLowerCase().includes(searchLower) ||
      (r.accountHolderName || '').toLowerCase().includes(searchLower) ||
      (r.bankName || '').toLowerCase().includes(searchLower) ||
      (r.accountNumber || '').toLowerCase().includes(searchLower) ||
      (r.ifsc || '').toLowerCase().includes(searchLower) ||
      (r.upiId || '').toLowerCase().includes(searchLower) ||
      (r.userEmail || '').toLowerCase().includes(searchLower) ||
      (r.accountInfo || '').toLowerCase().includes(searchLower) ||
      r.id.toLowerCase().includes(searchLower) ||
      (r.userId || '').toLowerCase().includes(searchLower) ||
      (r.transactionRef || '').toLowerCase().includes(searchLower);
    
    return matchesFilter && matchesSearch;
  });

  const totalPendingAmount = requests
    .filter(r => r.status === 'pending')
    .reduce((sum, r) => sum + r.amount, 0);

  const totalApprovedAmount = requests
    .filter(r => r.status === 'completed')
    .reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="w-full max-w-full min-w-0 space-y-4 sm:space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-5 right-5 z-[250] flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-2xl animate-in slide-in-from-top-4 duration-300 ${
          toast.type === 'success' 
            ? 'bg-emerald-950/95 text-emerald-300 border-emerald-500/40' 
            : 'bg-rose-950/95 text-rose-300 border-rose-500/40'
        }`}>
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <div>
            <h4 className="font-bold text-xs text-white">{toast.title}</h4>
            <p className="text-[11px] leading-snug mt-0.5">{toast.message}</p>
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-violet-950/70 via-slate-900 to-indigo-950/70 border border-violet-500/30 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-violet-500 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-violet-500/25 font-black shrink-0">
              <IndianRupee className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight">
                  Creator Withdrawal Requests
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                  Bank & UPI Live
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">
                Masti Video App ke users ke paise nikaalne ke sabhi requests: <strong>Amount, Naam, Bank Name, Account Number, IFSC (FCI) aur UPI ID</strong> yahan real-time dikhte hain.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={handleAddExample}
              disabled={processingAction}
              className="px-3.5 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600 border border-violet-500/40 text-violet-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Example ID</span>
            </button>
            <button
              type="button"
              onClick={() => loadRequests(false)}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-400 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Requests</span>
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Pending Requests</span>
              <span className="text-xl sm:text-2xl font-black text-amber-400 mt-0.5 block">
                {requests.filter(r => r.status === 'pending').length} Requests
              </span>
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-400 text-xs font-bold border border-amber-500/30 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>Review</span>
            </div>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Pending Amount</span>
              <span className="text-xl sm:text-2xl font-black text-rose-400 mt-0.5 block">
                ₹{totalPendingAmount.toFixed(2)}
              </span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-400 font-black text-xs border border-rose-500/20">
              ⏳
            </div>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Paid Out Amount</span>
              <span className="text-xl sm:text-2xl font-black text-emerald-400 mt-0.5 block">
                ₹{totalApprovedAmount.toFixed(2)}
              </span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 font-black text-xs border border-emerald-500/20">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-slate-900 border border-slate-800">
        {/* Filter buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Requests' },
            { id: 'pending', label: 'Pending' },
            { id: 'completed', label: 'Approved (Paid)' },
            { id: 'rejected', label: 'Rejected' },
            { id: 'bank', label: '🏦 Bank' },
            { id: 'upi', label: '⚡ UPI' },
          ].map(tab => {
            const isActive = activeFilter === tab.id;
            const count = requests.filter(r => {
              if (tab.id === 'all') return true;
              if (tab.id === 'bank') return r.method === 'bank_transfer' || r.method === 'bank';
              if (tab.id === 'upi') return r.method === 'upi' || r.method === 'paytm';
              return r.status === tab.id;
            }).length;
            
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  isActive
                    ? 'bg-violet-600 text-white border-violet-500 shadow-md shadow-violet-600/20'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`ml-1.5 px-1.5 py-0.2 rounded-md text-[9px] font-mono font-black ${
                  isActive ? 'bg-violet-800 text-violet-100' : 'bg-slate-900 text-slate-500'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Clear Paid */}
        <div className="flex flex-wrap items-center gap-2 md:max-w-md w-full justify-end">
          {requests.some(r => r.status === 'completed') && (
            <button
              type="button"
              onClick={() => {
                const paidIds = requests.filter(r => r.status === 'completed').map(r => r.id);
                setBulkDeleteIds(paidIds);
                setBulkDeleteLabel(`sabhi ${paidIds.length} Approved (Paid)`);
              }}
              className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
              title="Delete all Approved (Paid) requests"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Paid ({requests.filter(r => r.status === 'completed').length})</span>
            </button>
          )}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Name, A/C No, IFSC, UPI ID, Bank..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all font-mono"
            />
          </div>
        </div>
      </div>

      {/* Main Table / Mobile Responsive List */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-xl">
        {filteredRequests.length === 0 ? (
          <div className="p-8 sm:p-12 text-center text-slate-500">
            <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
              <AlertCircle className="w-9 h-9 text-slate-600" />
              <p className="font-bold text-slate-300 text-sm">Koi Withdrawal Request Nahi Mili</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Masti Video App par jab koi user Bank ya UPI se withdraw karega, to unka Amount, Naam, Account Number, Bank Name, IFSC aur UPI yahan aa jayega.
              </p>
              <button
                type="button"
                onClick={handleAddExample}
                disabled={processingAction}
                className="mt-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-violet-600/20"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{processingAction ? 'Adding...' : 'Add Example ID'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-violet-500/40 px-4 sm:px-5 py-3 m-3 lg:m-4 rounded-2xl shadow-lg">
                <span className="text-xs font-bold text-violet-300">
                  {selectedIds.length} request(s) selected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs cursor-pointer transition-all"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkDeleteIds(selectedIds);
                      setBulkDeleteLabel(`select kiye gaye ${selectedIds.length}`);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-rose-600/20 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Selected ({selectedIds.length})</span>
                  </button>
                </div>
              </div>
            )}

            {/* Mobile Select All Header */}
            <div className="lg:hidden flex items-center justify-between px-4 py-2.5 bg-slate-900/70 border-b border-slate-800 text-xs">
              <label className="flex items-center gap-2.5 font-bold text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filteredRequests.length > 0 && filteredRequests.every(r => selectedIds.includes(r.id))}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds(filteredRequests.map(r => r.id));
                    } else {
                      setSelectedIds([]);
                    }
                  }}
                  className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-violet-600 focus:ring-violet-500 cursor-pointer"
                />
                <span>Select All ({filteredRequests.length})</span>
              </label>
              <span className="text-[10px] text-slate-400">UID par click karke bhi delete karein</span>
            </div>

            {/* Mobile View: High-Density Card with Labeled Fields */}
            <div className="lg:hidden divide-y divide-slate-800/80">
              {filteredRequests.map(r => {
                const isBank = r.method === 'bank_transfer' || r.method === 'bank';
                const holderName = r.accountHolderName || r.userName || 'Masti Creator';
                const bankName = r.bankName || (isBank ? 'Bank Transfer' : undefined);
                const isSelected = selectedIds.includes(r.id);

                return (
                  <div key={r.id} className={`p-4 space-y-3 text-xs transition-colors ${isSelected ? 'bg-violet-950/20' : 'bg-slate-950'}`}>
                    {/* Top Row: Checkbox + User + Amount */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds(prev => (prev.includes(r.id) ? prev : [...prev, r.id]));
                            } else {
                              setSelectedIds(prev => prev.filter(id => id !== r.id));
                            }
                          }}
                          aria-label={`Select ${holderName}`}
                          className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-violet-600 focus:ring-violet-500 cursor-pointer shrink-0"
                        />
                        <div className="relative w-10 h-10 rounded-2xl border-2 border-violet-500/40 overflow-hidden bg-slate-900 shrink-0">
                          {r.avatarUrl ? (
                            <img
                              src={r.avatarUrl}
                              alt={holderName}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(holderName)}`;
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-600 to-indigo-700 text-white font-extrabold text-xs">
                              {holderName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-white text-sm truncate flex items-center gap-1.5">
                            <span>{holderName}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(r)}
                            title="User ID par click karke is withdrawal request ko delete karein"
                            className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-violet-500/10 hover:bg-rose-600/20 border border-violet-500/25 hover:border-rose-500/40 text-[10px] text-violet-300 hover:text-rose-300 font-mono font-bold truncate max-w-full cursor-pointer transition-colors"
                          >
                            <span className="truncate">UID: {r.userId}</span>
                            <Trash2 className="w-2.5 h-2.5 shrink-0 opacity-75" />
                          </button>
                          {r.userEmail && (
                            <div className="text-[10px] text-slate-500 truncate">
                              {r.userEmail}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Amount & Status */}
                      <div className="text-right shrink-0 space-y-1">
                        <div className="inline-flex items-center gap-0.5 font-black text-emerald-400 text-base">
                          <IndianRupee className="w-4 h-4" />
                          <span>{r.amount.toFixed(2)}</span>
                        </div>
                        <div>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                            r.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 animate-pulse'
                              : r.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}>
                            {r.status === 'completed' ? 'APPROVED / PAID' : r.status === 'pending' ? 'PENDING' : 'REJECTED'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Detailed Payment Block (All required fields visibly labeled) */}
                    <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                        <span className="font-bold text-[10px] uppercase text-slate-300 flex items-center gap-1.5">
                          {isBank ? <Building2 className="w-3.5 h-3.5 text-blue-400" /> : <QrCode className="w-3.5 h-3.5 text-indigo-400" />}
                          <span>{isBank ? '🏦 Bank Transfer' : '⚡ UPI Payment'}</span>
                        </span>
                        <span className="text-[10px] text-slate-400">{formatDate(r.createdAt)}</span>
                      </div>

                      {/* Naam / Beneficiary */}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[11px] text-slate-400">Naam (Account Holder):</span>
                        <span className="font-bold text-white text-right">{holderName}</span>
                      </div>

                      {isBank ? (
                        <>
                          {/* Bank Name */}
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-[11px] text-slate-400">Bank Name (Bank Ka Naam):</span>
                            <span className="font-bold text-indigo-300 text-right">{bankName || 'State Bank of India'}</span>
                          </div>

                          {/* Account Number */}
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-[11px] text-slate-400">Account Number:</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-white bg-slate-950 px-2 py-0.5 rounded border border-slate-800 select-all">
                                {r.accountNumber || r.accountInfo}
                              </span>
                              {r.accountNumber && (
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(r.accountNumber!, 'Account Number')}
                                  className="p-1 text-slate-400 hover:text-white rounded bg-slate-800"
                                  title="Copy Account Number"
                                >
                                  {copiedKey === 'Account Number' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* IFSC Code */}
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-[11px] text-slate-400">IFSC Code (FCI / IFSC):</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-amber-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800 select-all">
                                {r.ifsc || 'N/A'}
                              </span>
                              {r.ifsc && (
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(r.ifsc!, 'IFSC Code')}
                                  className="p-1 text-slate-400 hover:text-white rounded bg-slate-800"
                                  title="Copy IFSC Code"
                                >
                                  {copiedKey === 'IFSC Code' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                </button>
                              )}
                            </div>
                          </div>
                        </>
                      ) : (
                        /* UPI ID */
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[11px] text-slate-400">UPI ID:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-violet-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800 select-all break-all">
                              {r.upiId || r.accountInfo}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(r.upiId || r.accountInfo, 'UPI ID')}
                              className="p-1 text-slate-400 hover:text-white rounded bg-slate-800 shrink-0"
                              title="Copy UPI ID"
                            >
                              {copiedKey === 'UPI ID' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Transaction Reference / UTR */}
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
                        <span>Ref / UTR:</span>
                        <span className="font-mono text-slate-300 select-all">{r.transactionRef || 'Pending'}</span>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => copyAllDetails(r)}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Copy All Payment Details"
                      >
                        <Copy className="w-3 h-3 text-indigo-400" />
                        <span>Copy All</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(r)}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        title="View Full Receipt"
                      >
                        <FileText className="w-3 h-3 text-cyan-400" />
                        <span>Details</span>
                      </button>

                      {r.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setApprovingItem(r);
                              setTxnRef('');
                            }}
                            className="flex-1 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-all shadow-md shadow-emerald-600/20"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve & Pay</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingItem(r)}
                            className="p-1.5 px-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-800/50 text-rose-300 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                            title="Reject and Refund"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(r)}
                            className="p-1.5 px-2.5 rounded-xl bg-rose-950/50 hover:bg-rose-900 border border-rose-800/60 text-rose-300 hover:text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                            title="Delete Request"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeletingItem(r)}
                          className="ml-auto px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                          title="Delete Request"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Full Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="p-4 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={filteredRequests.length > 0 && filteredRequests.every(r => selectedIds.includes(r.id))}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(filteredRequests.map(r => r.id));
                          } else {
                            setSelectedIds([]);
                          }
                        }}
                        className="rounded bg-slate-950 border-slate-700 text-violet-600 focus:ring-violet-500 cursor-pointer"
                      />
                    </th>
                    <th className="p-4">Creator / User ID</th>
                    <th className="p-4">Withdraw Amount</th>
                    <th className="p-4">Payment Method</th>
                    <th className="p-4">Bank / UPI Details</th>
                    <th className="p-4">Request Date</th>
                    <th className="p-4">Ref / UTR</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {filteredRequests.map(r => {
                    const isBank = r.method === 'bank_transfer' || r.method === 'bank';
                    const holderName = r.accountHolderName || r.userName || 'Masti Creator';
                    const bankName = r.bankName || (isBank ? 'State Bank of India' : undefined);

                    return (
                      <tr key={r.id} className="hover:bg-slate-900/40 transition-colors">
                        {/* Checkbox */}
                        <td className="p-4 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(r.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedIds(prev => [...prev, r.id]);
                              } else {
                                setSelectedIds(prev => prev.filter(id => id !== r.id));
                              }
                            }}
                            className="rounded bg-slate-950 border-slate-700 text-violet-600 focus:ring-violet-500 cursor-pointer"
                          />
                        </td>
                        {/* Creator */}
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-10 h-10 rounded-2xl border-2 border-violet-500/40 overflow-hidden bg-slate-900 shrink-0">
                              {r.avatarUrl ? (
                                <img
                                  src={r.avatarUrl}
                                  alt={holderName}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(holderName)}`;
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-600 to-indigo-700 text-white font-extrabold text-xs">
                                  {holderName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <span className="font-extrabold text-white text-xs sm:text-sm">
                                {holderName}
                              </span>
                              <button
                                type="button"
                                onClick={() => setDeletingItem(r)}
                                title="User ID par click karke is withdrawal request ko delete karein"
                                className="inline-flex items-center gap-1 w-fit px-1.5 py-0.5 rounded-md bg-violet-500/10 hover:bg-rose-600/20 border border-violet-500/25 hover:border-rose-500/40 text-[10px] text-violet-300 hover:text-rose-300 font-mono font-bold cursor-pointer transition-colors"
                              >
                                <span>UID: {r.userId}</span>
                                <Trash2 className="w-2.5 h-2.5 shrink-0 opacity-75" />
                              </button>
                              {r.userEmail && (
                                <span className="text-[10px] text-slate-500 truncate max-w-[140px]">
                                  {r.userEmail}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Amount */}
                        <td className="p-4">
                          <div className="inline-flex items-center gap-1 font-black text-emerald-400 text-base">
                            <IndianRupee className="w-4 h-4" />
                            <span>{r.amount.toFixed(2)}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 block font-medium">INR (₹)</span>
                        </td>

                        {/* Method */}
                        <td className="p-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border ${
                            isBank
                              ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                              : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                          }`}>
                            {isBank ? <Building2 className="w-3.5 h-3.5" /> : <QrCode className="w-3.5 h-3.5" />}
                            <span>{isBank ? 'Bank Transfer' : 'UPI Pay'}</span>
                          </span>
                        </td>

                        {/* Detailed Bank / UPI Breakdown */}
                        <td className="p-4">
                          <div className="space-y-1.5 min-w-[280px] max-w-[340px] bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                            {/* Naam / Holder */}
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-slate-400 font-medium">Naam:</span>
                              <span className="font-bold text-white">{holderName}</span>
                            </div>

                            {isBank ? (
                              <>
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="text-slate-400 font-medium">Bank Name:</span>
                                  <span className="font-semibold text-indigo-300">{bankName}</span>
                                </div>

                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="text-slate-400 font-medium">Account No:</span>
                                  <div className="flex items-center gap-1">
                                    <span className="font-mono font-bold text-white bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 select-all">
                                      {r.accountNumber || r.accountInfo}
                                    </span>
                                    {r.accountNumber && (
                                      <button
                                        type="button"
                                        onClick={() => copyToClipboard(r.accountNumber!, 'Account Number')}
                                        className="p-1 text-slate-400 hover:text-white"
                                        title="Copy A/C No"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="text-slate-400 font-medium">IFSC (FCI):</span>
                                  <div className="flex items-center gap-1">
                                    <span className="font-mono font-bold text-amber-300 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 select-all">
                                      {r.ifsc || 'N/A'}
                                    </span>
                                    {r.ifsc && (
                                      <button
                                        type="button"
                                        onClick={() => copyToClipboard(r.ifsc!, 'IFSC Code')}
                                        className="p-1 text-slate-400 hover:text-white"
                                        title="Copy IFSC"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-slate-400 font-medium">UPI ID:</span>
                                <div className="flex items-center gap-1">
                                  <span className="font-mono font-bold text-violet-300 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 select-all">
                                    {r.upiId || r.accountInfo}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(r.upiId || r.accountInfo, 'UPI ID')}
                                    className="p-1 text-slate-400 hover:text-white"
                                    title="Copy UPI ID"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="pt-1 border-t border-slate-800 flex justify-end">
                              <button
                                type="button"
                                onClick={() => copyAllDetails(r)}
                                className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1"
                              >
                                <Copy className="w-2.5 h-2.5" />
                                <span>Copy Full Details</span>
                              </button>
                            </div>
                          </div>
                        </td>

                        {/* Created At */}
                        <td className="p-4 text-slate-400 whitespace-nowrap text-[11px]">
                          {formatDate(r.createdAt)}
                        </td>

                        {/* Ref/Transaction ID */}
                        <td className="p-4 font-mono text-[11px] text-slate-300 select-all">
                          {r.transactionRef || 'N/A'}
                        </td>

                        {/* Status */}
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase border ${
                            r.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 animate-pulse'
                              : r.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}>
                            {r.status === 'pending' && <Clock className="w-3 h-3" />}
                            {r.status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
                            {r.status === 'rejected' && <XCircle className="w-3 h-3" />}
                            <span>{r.status === 'completed' ? 'APPROVED' : r.status === 'pending' ? 'PENDING' : 'REJECTED'}</span>
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedReceipt(r)}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 cursor-pointer"
                              title="Full Receipt"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>

                            {r.status === 'pending' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setApprovingItem(r);
                                    setTxnRef('');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs transition-all flex items-center gap-1 cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95"
                                  title="Approve Payout"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>APPROVE</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRejectingItem(r)}
                                  className="px-2.5 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-800/50 text-rose-300 font-bold text-xs transition-all flex items-center gap-1 cursor-pointer"
                                  title="Reject & Refund"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>REJECT</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingItem(r)}
                                  className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/80 text-rose-400 hover:text-white border border-rose-900/50 cursor-pointer"
                                  title="Delete Request"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDeletingItem(r)}
                                className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                                title="Delete Request"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* APPROVAL MODAL */}
      {approvingItem && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-3 text-emerald-400">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-white text-base">Approve & Mark Payout Completed</h3>
                  <p className="text-xs text-slate-400">Creator ko paise transfer karne ke baad yahan se approve karein.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApprovingItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Structured Details Preview */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span>Withdrawal Amount:</span>
                <span className="font-black text-emerald-400 text-base">₹{approvingItem.amount.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Account Holder (Naam):</span>
                <span className="font-bold text-white">{approvingItem.accountHolderName || approvingItem.userName}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>User ID:</span>
                <span className="font-mono text-violet-300">{approvingItem.userId}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Method:</span>
                <span className="font-semibold text-white capitalize">{approvingItem.method.replace('_', ' ')}</span>
              </div>

              {(approvingItem.method === 'bank_transfer' || approvingItem.method === 'bank') ? (
                <>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Bank Name:</span>
                    <span className="font-bold text-indigo-300">{approvingItem.bankName || 'State Bank of India'}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Bank Account Number:</span>
                    <span className="font-mono font-bold text-white bg-slate-900 px-2 py-0.5 rounded border border-slate-800 select-all">
                      {approvingItem.accountNumber || approvingItem.accountInfo}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>IFSC Code (FCI):</span>
                    <span className="font-mono font-bold text-amber-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 select-all">
                      {approvingItem.ifsc || 'N/A'}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between text-slate-300">
                  <span>UPI ID:</span>
                  <span className="font-mono font-bold text-violet-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 select-all">
                    {approvingItem.upiId || approvingItem.accountInfo}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">Bank UTR / Transaction Reference ID</label>
              <input
                type="text"
                value={txnRef}
                onChange={(e) => setTxnRef(e.target.value)}
                placeholder="e.g. UTR1234567890 ya UPI_9823..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all font-mono"
              />
              <span className="text-[10px] text-slate-500 block">Khali chhodne par automatic system reference number create ho jayega.</span>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">Extra Note for User (Optional)</label>
              <input
                type="text"
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
                placeholder="e.g. Aapke account mein payment transfer kar diya gaya hai"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-all"
              />
              <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/20 text-[11px] text-emerald-300">
                Masti Video App user ko turant <strong>₹{approvingItem.amount.toFixed(2)}</strong> payment approval ka message + notification jayega.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setApprovingItem(null);
                  setApprovalNote('');
                }}
                disabled={processingAction}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApprove}
                disabled={processingAction}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-slate-950 cursor-pointer flex items-center gap-1.5 active:scale-95 transition-all shadow-lg shadow-emerald-600/20"
              >
                {processingAction ? 'Processing...' : `Confirm & Send ₹${approvingItem.amount.toFixed(2)} Paid Msg`}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* REJECTION MODAL */}
      {rejectingItem && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center border border-rose-500/20">
                <XCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-white text-base">Reject Withdrawal Request?</h3>
                <p className="text-xs text-slate-400">User ko turant reject ka message Masti Video App par jayega.</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-rose-500/20 space-y-2 text-xs">
              <p className="text-slate-300 leading-relaxed">
                <strong>{rejectingItem.accountHolderName || rejectingItem.userName}</strong> ki <strong>₹{rejectingItem.amount.toFixed(2)}</strong> withdrawal request reject ho jayegi{rejectingItem.deductedFromWallet !== false ? ' aur rashi wallet mein refund kar di jayegi' : ''}.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">Rejection Message / Reason (User ko dikhega)</label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Galat UPI ID / Bank details match nahi hui"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-rose-500 transition-all"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRejectingItem(null);
                  setRejectReason('');
                }}
                disabled={processingAction}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReject}
                disabled={processingAction}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer flex items-center gap-1.5 active:scale-95 transition-all"
              >
                {processingAction ? 'Processing...' : 'Yes, Reject & Send Message'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* FULL RECEIPT / DETAILS MODAL */}
      {selectedReceipt && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 text-white">
                <FileText className="w-5 h-5 text-indigo-400" />
                <h3 className="font-extrabold text-base">Withdrawal Request Receipt</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-xs text-slate-400">Withdraw Amount:</span>
                <span className="text-xl font-black text-emerald-400 font-mono">₹{selectedReceipt.amount.toFixed(2)}</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Creator / Beneficiary Name:</span>
                  <span className="font-bold text-white">{selectedReceipt.accountHolderName || selectedReceipt.userName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">User ID:</span>
                  <span className="font-mono text-violet-300">{selectedReceipt.userId}</span>
                </div>
                {selectedReceipt.userEmail && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Email:</span>
                    <span className="text-slate-300">{selectedReceipt.userEmail}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Payment Method:</span>
                  <span className="font-semibold text-white capitalize">{selectedReceipt.method.replace('_', ' ')}</span>
                </div>
                {(selectedReceipt.method === 'bank_transfer' || selectedReceipt.method === 'bank') ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Bank Name (Bank Ka Naam):</span>
                      <span className="font-bold text-indigo-300">{selectedReceipt.bankName || 'State Bank of India'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Account Number:</span>
                      <span className="font-mono font-bold text-white select-all">{selectedReceipt.accountNumber || selectedReceipt.accountInfo}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">IFSC Code (FCI / IFSC):</span>
                      <span className="font-mono font-bold text-amber-300 select-all">{selectedReceipt.ifsc || 'N/A'}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">UPI ID:</span>
                    <span className="font-mono font-bold text-violet-300 select-all">{selectedReceipt.upiId || selectedReceipt.accountInfo}</span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                  <span className="text-slate-400">Transaction Ref / UTR:</span>
                  <span className="font-mono text-slate-300 select-all">{selectedReceipt.transactionRef}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Request Date:</span>
                  <span className="text-slate-300">{formatDate(selectedReceipt.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Current Status:</span>
                  <span className="font-extrabold uppercase text-white">{selectedReceipt.status}</span>
                </div>
                {selectedReceipt.adminMessage && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-1">
                    <span className="text-slate-400 block">Sent User Message:</span>
                    <p className="text-[11px] text-emerald-300 bg-slate-900 p-2.5 rounded-xl border border-slate-800 leading-relaxed">
                      {selectedReceipt.adminMessage}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => copyAllDetails(selectedReceipt)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-indigo-400" />
                <span>Copy Full Details</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingItem(selectedReceipt)}
                  className="px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* SINGLE DELETE CONFIRMATION MODAL */}
      {deletingItem && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center border border-rose-500/20 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-white text-base">Delete Withdrawal Request?</h3>
                <p className="text-xs text-slate-400">Yeh record permanently delete ho jayega.</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-rose-500/20 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span>Creator:</span>
                <span className="font-bold text-white">{deletingItem.accountHolderName || deletingItem.userName || 'Creator'}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Amount:</span>
                <span className="font-black text-emerald-400">₹{deletingItem.amount.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Status:</span>
                <span className="font-bold uppercase text-slate-200">
                  {deletingItem.status === 'completed' ? 'Approved (Paid)' : deletingItem.status}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                disabled={processingAction}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmSingleDelete}
                disabled={processingAction}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{processingAction ? 'Deleting...' : 'Yes, Delete'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* BULK DELETE CONFIRMATION MODAL */}
      {bulkDeleteIds && bulkDeleteIds.length > 0 && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center border border-rose-500/20 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-white text-base">Delete Multiple Requests?</h3>
                <p className="text-xs text-slate-400">Kya aap {bulkDeleteLabel} withdrawal requests ko delete karna chahte hain?</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setBulkDeleteIds(null);
                  setBulkDeleteLabel('');
                }}
                disabled={processingAction}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmBulkDelete}
                disabled={processingAction}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{processingAction ? 'Deleting...' : `Delete ${bulkDeleteIds.length} Request(s)`}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

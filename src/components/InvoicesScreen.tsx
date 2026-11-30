import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  FileCheck2,
  FileText,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { Customer, Invoice, InvoicePaymentStatus, Order } from '../types/tradeflow';
import {
  createInvoice,
  getInvoice,
  getInvoices,
  updatePaymentStatus,
} from '../services/invoiceService';

interface InvoicesScreenProps {
  orders?: Order[];
  customers?: Customer[];
  onShowToast?: (message: string) => void;
}

const FILTER_TABS: ('All' | InvoicePaymentStatus)[] = ['All', 'Paid', 'Unpaid'];
const PAGE_SIZE = 5;

export const InvoicesScreen: React.FC<InvoicesScreenProps> = ({
  orders = [],
  customers = [],
  onShowToast,
}) => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'All' | InvoicePaymentStatus>('All');
  const [currentPage, setCurrentPage] = useState(1);

  // Detail Modal state
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [detailedInvoice, setDetailedInvoice] = useState<any | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isUpdatingPayment, setIsUpdatingPayment] = useState(false);

  // Create Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [formOrderId, setFormOrderId] = useState<string>('');
  const [formCustomerName, setFormCustomerName] = useState<string>('');
  const [formAmount, setFormAmount] = useState<string>('1250');
  const [formDueDays, setFormDueDays] = useState<number>(30);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadInvoices = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getInvoices();
      const list = Array.isArray(data) ? data : [];
      const normalized: Invoice[] = list.map((item: any) => ({
        id: String(item.id || item._id),
        invoice_number: item.invoice_number || `INV-${String(item.id || item._id).slice(0, 8).toUpperCase()}`,
        order_id: String(item.order_id || ''),
        customer_id: item.customer_id ? String(item.customer_id) : undefined,
        customer_name: item.customer_name || 'Apex Logistics',
        items: Array.isArray(item.items) ? item.items : [],
        total_amount: Number(item.total_amount) || 0,
        payment_status: item.payment_status === 'Paid' ? 'Paid' : 'Unpaid',
        invoice_date: item.invoice_date || 'Nov 30, 2026',
        due_date: item.due_date || 'Dec 30, 2026',
        created_at: item.created_at,
      }));
      setInvoices(normalized);
    } catch (err: any) {
      console.error('Failed to load invoices from server:', err);
      setError(err?.message || 'Failed to connect to backend server');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesSearch =
        !q ||
        inv.invoice_number.toLowerCase().includes(q) ||
        inv.customer_name.toLowerCase().includes(q) ||
        inv.order_id.toLowerCase().includes(q);
      const matchesFilter = activeFilter === 'All' || inv.payment_status === activeFilter;
      return matchesSearch && matchesFilter;
    });
  }, [invoices, searchQuery, activeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedInvoices = filteredInvoices.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const openInvoiceDetails = async (inv: Invoice) => {
    setSelectedInvoice(inv);
    setDetailedInvoice(null);
    setIsLoadingDetails(true);
    try {
      const detail = await getInvoice(inv.id);
      setDetailedInvoice(detail);
    } catch (err: any) {
      console.error('Failed to load invoice details:', err);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleTogglePayment = async (invId: string, currentStatus: InvoicePaymentStatus) => {
    const nextStatus: InvoicePaymentStatus = currentStatus === 'Paid' ? 'Unpaid' : 'Paid';
    setIsUpdatingPayment(true);
    try {
      await updatePaymentStatus(invId, nextStatus);
      if (selectedInvoice && selectedInvoice.id === invId) {
        setSelectedInvoice({ ...selectedInvoice, payment_status: nextStatus });
      }
      setSuccessMsg(`Invoice payment status updated to ${nextStatus}.`);
      setTimeout(() => setSuccessMsg(null), 4000);
      await loadInvoices();
      if (onShowToast) onShowToast(`Invoice marked as ${nextStatus}`);
    } catch (err: any) {
      console.error('Failed to update payment status:', err);
      setError(err?.message || 'Failed to update payment status');
    } finally {
      setIsUpdatingPayment(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const payload: any = {
      due_days: Number(formDueDays) || 30,
    };

    if (formOrderId) {
      payload.order_id = formOrderId;
    } else {
      payload.customer_name = formCustomerName.trim() || 'Apex Logistics';
      payload.total_amount = Math.max(1, Number(formAmount) || 1250);
    }

    try {
      const created = await createInvoice(payload);
      setCreateOpen(false);
      setSuccessMsg(`Invoice ${created.invoice_number} created successfully.`);
      setTimeout(() => setSuccessMsg(null), 4000);
      await loadInvoices();
      if (onShowToast) onShowToast(`Invoice ${created.invoice_number} generated`);
    } catch (err: any) {
      console.error('Error creating invoice:', err);
      setFormError(err?.message || 'Failed to create invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalOutstanding = useMemo(() => {
    return invoices
      .filter((inv) => inv.payment_status === 'Unpaid')
      .reduce((sum, inv) => sum + inv.total_amount, 0);
  }, [invoices]);

  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* 1) Page Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="font-display text-2xl font-semibold text-on-surface tracking-tight truncate">
            Invoices & Billing
          </h1>
          <span className="text-xs font-medium text-on-surface-variant tabular-nums whitespace-nowrap">
            {invoices.length} Invoices · ${totalOutstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })} Unpaid
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Refresh invoices from database"
            aria-label="Refresh invoices"
            onClick={loadInvoices}
            disabled={isLoading}
            className="w-10 h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            id="create-invoice-btn"
            onClick={() => {
              setFormError(null);
              setFormOrderId(orders[0]?.id || '');
              setFormCustomerName(customers[0]?.company || 'Apex Logistics');
              setFormAmount('1250');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg bg-secondary text-on-secondary text-sm font-semibold shadow-xs hover:bg-secondary-container active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Invoice</span>
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {successMsg && (
        <div className="p-3 rounded-lg bg-secondary/10 border border-secondary/30 text-secondary text-xs flex items-center justify-between gap-2">
          <span className="font-medium">{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Global Error Banner */}
      {error && (
        <div className="p-3 rounded-lg bg-error-container/60 border border-error/30 text-on-error-container text-xs flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadInvoices}
            className="px-2.5 py-1 rounded bg-error-container font-medium hover:bg-error/20 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2) Search Bar & Status Filter Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex items-center w-full lg:max-w-md bg-surface-container-lowest border border-outline-variant/40 rounded-lg px-3 h-10">
          <Search className="w-4 h-4 text-on-surface-variant mr-2.5 shrink-0" />
          <input
            id="invoice-search"
            type="text"
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by Invoice #, customer, or order ID..."
            className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              id="clear-invoice-search"
              aria-label="Clear search"
              onClick={() => {
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="w-7 h-7 flex items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-low transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div
          id="invoice-status-tabs"
          role="tablist"
          aria-label="Filter invoices by payment status"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        >
          {FILTER_TABS.map((status) => {
            const isSelected = activeFilter === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setActiveFilter(status);
                  setCurrentPage(1);
                }}
                className={`px-3.5 h-8 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-secondary text-on-secondary shadow-xs'
                    : 'bg-surface-container-lowest border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3) Invoices List Cards / Loading / Empty */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center text-center py-16 px-4 bg-surface-container-lowest border border-outline-variant/40 rounded-xl gap-3">
          <div className="w-8 h-8 border-2 border-secondary border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium text-on-surface-variant">Loading invoices from MongoDB database (/invoices/)...</p>
        </div>
      ) : pagedInvoices.length > 0 ? (
        <div id="invoices-list" className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {pagedInvoices.map((inv) => (
            <article
              key={inv.id}
              className="invoice-card flex flex-col justify-between gap-3 bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 hover:border-outline-variant transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-bold text-on-surface">
                      {inv.invoice_number}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        inv.payment_status === 'Paid'
                          ? 'bg-secondary-fixed text-on-secondary-fixed-variant'
                          : 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                      }`}
                    >
                      {inv.payment_status}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-on-surface-variant truncate mt-1">
                    {inv.customer_name}
                  </span>
                  {inv.order_id && (
                    <span className="font-mono text-[11px] text-on-surface-variant truncate">
                      Ref: Order {inv.order_id}
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <span className="font-mono text-base font-semibold text-on-surface tabular-nums">
                    ${inv.total_amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-[11px] text-on-surface-variant flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" />
                    Due {inv.due_date}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-outline-variant/30">
                <div className="flex items-center gap-2 text-xs text-on-surface-variant min-w-0">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Calendar className="w-3.5 h-3.5" />
                    Issued {inv.invoice_date}
                  </span>
                  {inv.items.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums whitespace-nowrap">{inv.items.length} items</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    title={inv.payment_status === 'Paid' ? 'Mark as Unpaid' : 'Mark as Paid'}
                    onClick={() => handleTogglePayment(inv.id, inv.payment_status)}
                    className={`h-9 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
                      inv.payment_status === 'Paid'
                        ? 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                        : 'bg-secondary text-on-secondary hover:bg-secondary-container shadow-xs'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{inv.payment_status === 'Paid' ? 'Paid' : 'Mark Paid'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openInvoiceDetails(inv)}
                    className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold hover:bg-surface-container transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>View</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div
          id="empty-invoices"
          className="flex flex-col items-center justify-center text-center bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-10 gap-3"
        >
          <div className="w-12 h-12 rounded-xl bg-secondary-fixed text-on-secondary-fixed-variant flex items-center justify-center">
            <Receipt className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-semibold text-on-surface">
            {invoices.length === 0 ? 'No invoices in database' : 'No matching invoices'}
          </h2>
          <p className="text-xs text-on-surface-variant max-w-xs">
            {invoices.length === 0
              ? 'Your MongoDB database does not have any invoices yet. Click "Create Invoice" above to generate one.'
              : 'Try adjusting your search query or payment filter tabs.'}
          </p>
          {activeFilter !== 'All' && (
            <button
              type="button"
              onClick={() => setActiveFilter('All')}
              className="mt-1 px-4 h-9 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold hover:bg-surface-container transition-colors cursor-pointer"
            >
              Show All Invoices
            </button>
          )}
        </div>
      )}

      {/* 4) Pagination Footer */}
      {filteredInvoices.length > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-on-surface-variant tabular-nums">
            Page {safePage} of {totalPages} · {filteredInvoices.length} invoices
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface hover:bg-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface hover:bg-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Create Invoice Modal (POST /invoices/) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-primary/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) setCreateOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-invoice-title"
            className="w-full max-w-lg rounded-t-2xl sm:rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 id="create-invoice-title" className="font-display text-lg font-semibold text-on-surface">
                Create New Invoice
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                disabled={isSubmitting}
                onClick={() => setCreateOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="flex flex-col gap-3">
              {orders.length > 0 && (
                <div className="flex flex-col gap-1">
                  <label htmlFor="inv-order" className="text-xs font-medium text-on-surface-variant">
                    Link to Order (Auto-fills customer & line items)
                  </label>
                  <select
                    id="inv-order"
                    disabled={isSubmitting}
                    value={formOrderId}
                    onChange={(e) => {
                      const selId = e.target.value;
                      setFormOrderId(selId);
                      const target = orders.find((o) => o.id === selId);
                      if (target) {
                        setFormCustomerName(target.customer);
                        setFormAmount(String(target.amount));
                      }
                    }}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  >
                    <option value="">Standalone Invoice (Custom)</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.id} — {o.customer} (${o.amount})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!formOrderId && (
                <>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="inv-cust" className="text-xs font-medium text-on-surface-variant">
                      Customer Account
                    </label>
                    <input
                      id="inv-cust"
                      type="text"
                      required
                      disabled={isSubmitting}
                      value={formCustomerName}
                      onChange={(e) => setFormCustomerName(e.target.value)}
                      placeholder="e.g. Apex Logistics Corp"
                      className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="inv-amount" className="text-xs font-medium text-on-surface-variant">
                      Total Invoice Amount (USD)
                    </label>
                    <input
                      id="inv-amount"
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      disabled={isSubmitting}
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value)}
                      className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-mono text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                    />
                  </div>
                </>
              )}

              <div className="flex flex-col gap-1">
                <label htmlFor="inv-due-days" className="text-xs font-medium text-on-surface-variant">
                  Payment Due Term
                </label>
                <select
                  id="inv-due-days"
                  disabled={isSubmitting}
                  value={formDueDays}
                  onChange={(e) => setFormDueDays(Number(e.target.value))}
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                >
                  <option value={15}>Net 15 (15 Days)</option>
                  <option value={30}>Net 30 (30 Days)</option>
                  <option value={45}>Net 45 (45 Days)</option>
                  <option value={60}>Net 60 (60 Days)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/30">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setCreateOpen(false)}
                  className="h-10 px-4 rounded-lg bg-surface-container-low text-on-surface text-sm font-medium hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 px-5 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {isSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Generate Invoice</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Detail Drawer / Modal (GET /invoices/{invoice_id}) */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-primary/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUpdatingPayment) setSelectedInvoice(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-detail-title"
            className="w-full max-w-lg rounded-t-2xl sm:rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 id="invoice-detail-title" className="font-mono text-lg font-bold text-on-surface">
                    {selectedInvoice.invoice_number}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                      selectedInvoice.payment_status === 'Paid'
                        ? 'bg-secondary-fixed text-on-secondary-fixed-variant'
                        : 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                    }`}
                  >
                    {selectedInvoice.payment_status}
                  </span>
                </div>
                <p className="text-sm text-on-surface-variant mt-0.5">{selectedInvoice.customer_name}</p>
              </div>
              <button
                type="button"
                aria-label="Close invoice details"
                onClick={() => setSelectedInvoice(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-surface-container-low text-xs">
              <div>
                <span className="text-on-surface-variant block">Total Amount</span>
                <span className="font-mono text-base font-semibold text-on-surface tabular-nums">
                  ${selectedInvoice.total_amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div>
                <span className="text-on-surface-variant block">Payment Status</span>
                <span className="font-semibold text-sm text-secondary">
                  {selectedInvoice.payment_status}
                </span>
              </div>
              <div>
                <span className="text-on-surface-variant block">Invoice Date</span>
                <span className="font-medium text-on-surface">{selectedInvoice.invoice_date}</span>
              </div>
              <div>
                <span className="text-on-surface-variant block">Due Date</span>
                <span className="font-medium text-on-surface">{selectedInvoice.due_date}</span>
              </div>
            </div>

            {/* Line items list if fetched from backend */}
            {isLoadingDetails ? (
              <div className="flex items-center justify-center p-3 text-xs text-on-surface-variant gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Loading invoice item details...</span>
              </div>
            ) : detailedInvoice?.items && detailedInvoice.items.length > 0 ? (
              <div className="flex flex-col gap-1.5 p-3 rounded-lg bg-surface-container-low border border-outline-variant/30">
                <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  Invoice Line Items ({detailedInvoice.items.length})
                </span>
                <div className="flex flex-col divide-y divide-outline-variant/20">
                  {detailedInvoice.items.map((it: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between py-1.5 text-xs">
                      <div className="flex items-center gap-2">
                        <Package className="w-3.5 h-3.5 text-secondary" />
                        <span className="font-medium text-on-surface">{it.name}</span>
                        <span className="text-on-surface-variant">× {it.quantity}</span>
                      </div>
                      <span className="font-mono font-semibold text-on-surface">
                        ${Number(it.subtotal || it.price * it.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Payment Status Action (PATCH /invoices/{invoice_id}/payment) */}
            <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low border border-outline-variant/30">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-on-surface">Payment Action</span>
                <span className="text-[11px] text-on-surface-variant">
                  Update payment status in MongoDB Atlas
                </span>
              </div>
              <button
                type="button"
                disabled={isUpdatingPayment}
                onClick={() =>
                  handleTogglePayment(selectedInvoice.id, selectedInvoice.payment_status)
                }
                className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  selectedInvoice.payment_status === 'Paid'
                    ? 'bg-surface-container border border-outline-variant/40 text-on-surface hover:bg-surface-container-high'
                    : 'bg-secondary text-on-secondary hover:bg-secondary-container shadow-xs'
                }`}
              >
                {isUpdatingPayment ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {selectedInvoice.payment_status === 'Paid' ? 'Mark as Unpaid' : 'Mark as Paid'}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/30">
              <button
                type="button"
                onClick={() => {
                  onShowToast?.(`Invoice ${selectedInvoice.invoice_number}.pdf ready for download`);
                }}
                className="h-9 px-4 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold hover:bg-surface-container transition-colors cursor-pointer"
              >
                Print / Export
              </button>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="h-9 px-4 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-secondary-container transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

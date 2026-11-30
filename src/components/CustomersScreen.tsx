import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserSearch,
  X,
} from 'lucide-react';
import { Customer, CustomerStatus, CustomerTier } from '../types/tradeflow';
import {
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
} from '../services/customerService';

interface CustomersScreenProps {
  customers?: Customer[];
  onSaveCustomer?: (
    customer: Omit<Customer, 'id' | 'initials' | 'totalSpent' | 'ordersCount'>,
    existingId?: string
  ) => void;
  onDeleteCustomer?: (customerId: string) => void;
}

type SortMode = 'spent-desc' | 'orders-desc' | 'name-asc';
type FilterMode = 'all' | 'active' | 'enterprise' | 'at-risk';

const FILTER_CHIPS: { key: FilterMode; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'enterprise', label: 'Enterprise' },
  { key: 'at-risk', label: 'At Risk' },
];

const PAGE_SIZE = 5;

function computeInitials(company: string, contact?: string): string {
  const name = company.trim() || contact?.trim() || 'TF';
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'TF';
}

export const CustomersScreen: React.FC<CustomersScreenProps> = ({
  onSaveCustomer,
  onDeleteCustomer,
}) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('spent-desc');
  const [activeFilter, setActiveFilter] = useState<FilterMode>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formCompany, setFormCompany] = useState('');
  const [formContact, setFormContact] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formStatus, setFormStatus] = useState<CustomerStatus>('Active');
  const [formTier, setFormTier] = useState<CustomerTier>('enterprise');
  const [formRegion, setFormRegion] = useState('North America');

  const loadCustomers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCustomers();
      const list = Array.isArray(data) ? data : [];
      const normalized: Customer[] = list.map((item: any) => {
        const company = item.company || item.name || 'Unnamed Company';
        const contact = item.contact || item.name || 'Primary Contact';
        const email = item.email || '';
        const status: CustomerStatus =
          item.status === 'Active' || item.status === 'Pending' || item.status === 'Inactive'
            ? item.status
            : 'Active';
        const tier: CustomerTier =
          item.tier === 'enterprise' || item.tier === 'standard' || item.tier === 'at-risk'
            ? item.tier
            : 'standard';
        const totalSpent = Number(item.totalSpent) || 0;
        const ordersCount = Number(item.ordersCount) || 0;
        const region = item.region || item.address || 'Global';

        return {
          id: String(item.id || item._id),
          initials: item.initials || computeInitials(company, contact),
          company,
          contact,
          email,
          totalSpent,
          ordersCount,
          status,
          tier,
          region,
        };
      });
      setCustomers(normalized);
    } catch (err: any) {
      console.error('Failed to load customers from server:', err);
      setError(err?.message || 'Failed to connect to backend server');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = customers.filter((c) => {
      const matchesSearch =
        !q ||
        c.company.toLowerCase().includes(q) ||
        c.contact.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q);
      const matchesFilter =
        activeFilter === 'all' ||
        (activeFilter === 'active' && c.status === 'Active') ||
        (activeFilter === 'enterprise' && c.tier === 'enterprise') ||
        (activeFilter === 'at-risk' && (c.tier === 'at-risk' || c.status === 'Inactive'));
      return matchesSearch && matchesFilter;
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'spent-desc') return b.totalSpent - a.totalSpent;
      if (sortMode === 'orders-desc') return b.ordersCount - a.ordersCount;
      return a.company.localeCompare(b.company);
    });
  }, [customers, searchQuery, activeFilter, sortMode]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedCustomers = filteredAndSorted.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const openAddModal = () => {
    setEditingId(undefined);
    setFormError(null);
    setFormCompany('');
    setFormContact('');
    setFormEmail('');
    setFormPhone('');
    setFormStatus('Active');
    setFormTier('enterprise');
    setFormRegion('North America');
    setModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingId(c.id);
    setFormError(null);
    setFormCompany(c.company);
    setFormContact(c.contact);
    setFormEmail(c.email);
    setFormPhone('');
    setFormStatus(c.status);
    setFormTier(c.tier);
    setFormRegion(c.region);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      company: formCompany.trim(),
      contact: formContact.trim(),
      name: formContact.trim() || formCompany.trim(),
      email: formEmail.trim(),
      phone: formPhone.trim() || '9876543210',
      address: formRegion.trim() || 'Global',
      status: formStatus,
      tier: formTier,
      region: formRegion.trim() || 'Global',
    };

    setIsSubmitting(true);
    setFormError(null);
    try {
      if (editingId) {
        await updateCustomer(editingId, payload);
      } else {
        await createCustomer(payload);
      }
      setModalOpen(false);
      await loadCustomers();
      if (onSaveCustomer) {
        onSaveCustomer(payload, editingId);
      }
    } catch (err: any) {
      console.error('Error saving customer:', err);
      setFormError(err?.message || 'Failed to save customer');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (cust: Customer) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete ${cust.company} (${cust.contact})?`
    );
    if (!confirmDelete) return;

    setError(null);
    try {
      await deleteCustomer(cust.id);
      await loadCustomers();
      if (onDeleteCustomer) {
        onDeleteCustomer(cust.id);
      }
    } catch (err: any) {
      console.error('Error deleting customer:', err);
      setError(err?.message || 'Failed to delete customer');
    }
  };

  const getAvatarTone = (status: CustomerStatus) => {
    switch (status) {
      case 'Active':
        return 'bg-secondary-fixed text-on-secondary-fixed';
      case 'Pending':
        return 'bg-tertiary-fixed text-on-tertiary-fixed';
      case 'Inactive':
        return 'bg-error-container text-on-error-container';
    }
  };

  const getStatusBadge = (status: CustomerStatus) => {
    switch (status) {
      case 'Active':
        return 'bg-secondary-fixed text-on-secondary-fixed';
      case 'Pending':
        return 'bg-tertiary-fixed text-on-tertiary-fixed-variant';
      case 'Inactive':
        return 'bg-error-container text-on-error-container';
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="font-display text-2xl font-semibold text-on-surface tracking-tight truncate">
            Customers
          </h1>
          <span className="text-xs font-medium text-on-surface-variant tabular-nums whitespace-nowrap">
            {customers.length.toLocaleString()} Accounts
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Refresh customer list"
            aria-label="Refresh customers"
            onClick={loadCustomers}
            disabled={isLoading}
            className="w-10 h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            id="openAddModalBtn"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-secondary text-on-secondary text-sm font-semibold shadow-xs hover:bg-secondary-container active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      {/* Global Error Banner */}
      {error && (
        <div className="p-3 rounded-lg bg-error-container/60 border border-error/30 text-on-error-container text-xs flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadCustomers}
            className="px-2.5 py-1 rounded bg-error-container font-medium hover:bg-error/20 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search, Sort & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1">
          <div className="relative flex-1 lg:max-w-md min-w-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
            <input
              id="customerSearch"
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search company, contact, or email..."
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-secondary"
            />
          </div>

          <div className="relative shrink-0">
            <select
              id="customerSort"
              aria-label="Sort customers"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="h-10 pl-3 pr-8 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-xs font-semibold text-on-surface appearance-none focus:outline-none focus:border-secondary cursor-pointer"
            >
              <option value="spent-desc">Top Spent</option>
              <option value="orders-desc">Most Orders</option>
              <option value="name-asc">Name A–Z</option>
            </select>
            <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
          </div>
        </div>

        <div
          id="filterChips"
          role="tablist"
          aria-label="Filter customers"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        >
          {FILTER_CHIPS.map((chip) => {
            const isSelected = activeFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-filter={chip.key}
                onClick={() => {
                  setActiveFilter(chip.key);
                  setCurrentPage(1);
                }}
                className={`px-3.5 h-8 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-secondary text-on-secondary shadow-xs'
                    : 'bg-surface-container-lowest border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Customer Cards List / Loading / Empty */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center text-center py-16 px-4 bg-surface-container-lowest border border-outline-variant/40 rounded-xl gap-3">
          <div className="w-8 h-8 border-2 border-secondary border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium text-on-surface-variant">Loading customers from MongoDB database...</p>
        </div>
      ) : pagedCustomers.length > 0 ? (
        <div id="customerList" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {pagedCustomers.map((cust) => (
            <article
              key={cust.id}
              className="customer-card flex flex-col justify-between gap-3.5 p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/40 hover:border-outline-variant transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center font-display text-sm font-bold shrink-0 ${getAvatarTone(
                      cust.status
                    )}`}
                  >
                    {cust.initials}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="font-display text-base font-semibold text-on-surface truncate">
                        {cust.company}
                      </h2>
                      {cust.tier === 'enterprise' && (
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary shrink-0">
                          Enterprise
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant truncate mt-0.5">
                      {cust.contact} · {cust.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Edit ${cust.company}`}
                    onClick={() => openEditModal(cust)}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${cust.company}`}
                    onClick={() => handleDelete(cust)}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-error hover:bg-error-container hover:text-on-error-container transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-outline-variant/30">
                <div className="flex items-center gap-6">
                  <div className="flex flex-col">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                      Total Spent
                    </span>
                    <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                      ${cust.totalSpent.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                      Orders
                    </span>
                    <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                      {cust.ordersCount}
                    </span>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 ${getStatusBadge(
                    cust.status
                  )}`}
                >
                  {cust.status}
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div
          id="emptyState"
          className="flex flex-col items-center justify-center text-center p-10 rounded-xl bg-surface-container-lowest border border-outline-variant/40 gap-3"
        >
          <div className="w-12 h-12 rounded-xl bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center">
            <UserSearch className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-on-surface">
            {customers.length === 0 ? 'No customers in database' : 'No matching customers'}
          </h3>
          <p className="text-xs text-on-surface-variant max-w-xs">
            {customers.length === 0
              ? 'Your MongoDB database does not have any customer accounts yet. Click "Add Customer" above to create one.'
              : 'Try adjusting your search or clearing the active filter tabs.'}
          </p>
          {customers.length > 0 && (
            <button
              type="button"
              id="resetFiltersBtn"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
                setCurrentPage(1);
              }}
              className="mt-1 px-4 h-9 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold hover:bg-surface-container transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {/* Pagination Footer */}
      {filteredAndSorted.length > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-on-surface-variant tabular-nums">
            Showing{' '}
            <strong className="font-semibold text-on-surface">
              {filteredAndSorted.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredAndSorted.length)}
            </strong>{' '}
            of{' '}
            <strong className="font-semibold text-on-surface">
              {filteredAndSorted.length}
            </strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-9 h-9 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface flex items-center justify-center hover:bg-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="w-9 h-9 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface flex items-center justify-center hover:bg-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div
          id="customerModal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-primary/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) setModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modalTitle"
            className="w-full max-w-lg rounded-t-2xl sm:rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 id="modalTitle" className="font-display text-lg font-semibold text-on-surface">
                {editingId ? 'Edit Customer' : 'Add Customer'}
              </h2>
              <button
                type="button"
                id="closeModalBtn"
                aria-label="Close modal"
                disabled={isSubmitting}
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-medium">
                {formError}
              </div>
            )}

            <form id="customerForm" onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="inputCompany" className="text-xs font-medium text-on-surface-variant">
                  Company Name
                </label>
                <input
                  id="inputCompany"
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={formCompany}
                  onChange={(e) => setFormCompany(e.target.value)}
                  placeholder="e.g. Horizon Manufacturing"
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="inputContact" className="text-xs font-medium text-on-surface-variant">
                  Primary Contact
                </label>
                <input
                  id="inputContact"
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={formContact}
                  onChange={(e) => setFormContact(e.target.value)}
                  placeholder="e.g. Jordan Lee"
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="inputEmail" className="text-xs font-medium text-on-surface-variant">
                    Email Address
                  </label>
                  <input
                    id="inputEmail"
                    type="email"
                    required
                    disabled={isSubmitting}
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="jordan@horizon.io"
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="inputPhone" className="text-xs font-medium text-on-surface-variant">
                    Phone Number
                  </label>
                  <input
                    id="inputPhone"
                    type="tel"
                    disabled={isSubmitting}
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="e.g. +1-555-0142"
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="inputStatus" className="text-xs font-medium text-on-surface-variant">
                    Account Status
                  </label>
                  <select
                    id="inputStatus"
                    disabled={isSubmitting}
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as CustomerStatus)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  >
                    <option value="Active">Active</option>
                    <option value="Pending">Pending</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="inputTier" className="text-xs font-medium text-on-surface-variant">
                    Account Tier
                  </label>
                  <select
                    id="inputTier"
                    disabled={isSubmitting}
                    value={formTier}
                    onChange={(e) => setFormTier(e.target.value as CustomerTier)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  >
                    <option value="enterprise">Enterprise</option>
                    <option value="standard">Standard</option>
                    <option value="at-risk">At Risk</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="inputRegion" className="text-xs font-medium text-on-surface-variant">
                  Region / Location
                </label>
                <input
                  id="inputRegion"
                  type="text"
                  disabled={isSubmitting}
                  value={formRegion}
                  onChange={(e) => setFormRegion(e.target.value)}
                  placeholder="e.g. North America, EMEA"
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                {editingId && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      const target = customers.find((c) => c.id === editingId);
                      if (target) {
                        setModalOpen(false);
                        handleDelete(target);
                      }
                    }}
                    className="text-xs font-semibold text-error hover:underline cursor-pointer disabled:opacity-50"
                  >
                    Delete Account
                  </button>
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    id="cancelModalBtn"
                    disabled={isSubmitting}
                    onClick={() => setModalOpen(false)}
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
                    <span>{editingId ? 'Save Changes' : 'Save Customer'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

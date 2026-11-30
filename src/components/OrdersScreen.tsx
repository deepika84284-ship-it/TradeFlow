import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Package,
  PackageCheck,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { Customer, Order, OrderStatus, PaymentStatus } from '../types/tradeflow';
import {
  createOrder,
  getOrder,
  getOrders,
  updateOrderStatus,
} from '../services/orderService';

interface OrdersScreenProps {
  orders?: Order[];
  customers?: Customer[];
  onAddOrder?: (order: Omit<Order, 'id' | 'date' | 'relativeTime'>) => void;
  onUpdateOrderStatus?: (orderId: string, status: OrderStatus) => void;
  onShowToast?: (message: string) => void;
}

const STATUS_TABS: ('All' | OrderStatus)[] = [
  'All',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const PAGE_SIZE = 5;

export const OrdersScreen: React.FC<OrdersScreenProps> = ({
  customers = [],
  onAddOrder,
  onUpdateOrderStatus,
  onShowToast,
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeStatus, setActiveStatus] = useState<'All' | OrderStatus>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailedOrderData, setDetailedOrderData] = useState<any | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Create order form state
  const [formCustomer, setFormCustomer] = useState(customers[0]?.company ?? 'Apex Logistics');
  const [formAmount, setFormAmount] = useState('2450');
  const [formItems, setFormItems] = useState('8');
  const [formDestination, setFormDestination] = useState('Rotterdam Hub, NL');
  const [formCarrier, setFormCarrier] = useState('Maersk Express');
  const [formStatus, setFormStatus] = useState<OrderStatus>('Processing');

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getOrders();
      const list = Array.isArray(data) ? data : [];
      const normalized: Order[] = list.map((doc: any) => {
        const rawStatus = doc.status || 'Processing';
        const status: OrderStatus =
          rawStatus === 'Processing' || rawStatus === 'Shipped' || rawStatus === 'Delivered' || rawStatus === 'Cancelled'
            ? rawStatus
            : 'Processing';

        const rawPayment = doc.paymentStatus || doc.payment_status || 'Pending';
        const paymentStatus: PaymentStatus =
          rawPayment === 'Paid' || rawPayment === 'Pending' || rawPayment === 'Refunded'
            ? rawPayment
            : 'Pending';

        return {
          id: String(doc.id || doc._id || doc.order_number),
          customer: doc.customer || doc.customer_name || 'Apex Logistics',
          amount: Number(doc.amount || doc.total_amount) || 0,
          status,
          paymentStatus,
          date: doc.date || 'Nov 30, 2026',
          relativeTime: doc.relativeTime || 'Just now',
          itemsCount: Number(doc.itemsCount) || (Array.isArray(doc.items) ? doc.items.length : 1),
          destination: doc.destination || 'Rotterdam Hub, NL',
          carrier: doc.carrier || 'Maersk Express',
          notes: doc.notes || undefined,
        };
      });
      setOrders(normalized);
    } catch (err: any) {
      console.error('Failed to load orders from server:', err);
      setError(err?.message || 'Failed to connect to backend server');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const activeCount = useMemo(
    () => orders.filter((o) => o.status !== 'Cancelled').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesSearch =
        !q ||
        order.id.toLowerCase().includes(q) ||
        order.customer.toLowerCase().includes(q) ||
        order.destination.toLowerCase().includes(q);
      const matchesStatus = activeStatus === 'All' || order.status === activeStatus;
      return matchesSearch && matchesStatus;
    });
  }, [orders, searchQuery, activeStatus]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedOrders = filteredOrders.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleFilterChange = (status: 'All' | OrderStatus) => {
    setActiveStatus(status);
    setCurrentPage(1);
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setCurrentPage(1);
  };

  const handleOpenDetails = async (order: Order) => {
    setSelectedOrder(order);
    setDetailedOrderData(null);
    setLoadingDetails(true);
    try {
      const details = await getOrder(order.id);
      setDetailedOrderData(details);
    } catch (err: any) {
      console.error('Failed to fetch single order details:', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleStatusUpdate = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      await updateOrderStatus(orderId, nextStatus);
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder({ ...selectedOrder, status: nextStatus });
      }
      await loadOrders();
      if (onUpdateOrderStatus) {
        onUpdateOrderStatus(orderId, nextStatus);
      }
      if (onShowToast) {
        onShowToast(`Order marked as ${nextStatus}`);
      }
    } catch (err: any) {
      console.error('Failed to update order status:', err);
      setError(err?.message || 'Failed to update order status');
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Math.max(1, Number(formAmount) || 0);
    const parsedItems = Math.max(1, Math.round(Number(formItems) || 1));
    const paymentStatus: PaymentStatus =
      formStatus === 'Cancelled' ? 'Refunded' : formStatus === 'Processing' ? 'Pending' : 'Paid';

    const payload = {
      customer: formCustomer.trim() || 'Apex Logistics',
      customer_name: formCustomer.trim() || 'Apex Logistics',
      amount: parsedAmount,
      total_amount: parsedAmount,
      itemsCount: parsedItems,
      destination: formDestination.trim() || 'Rotterdam Hub, NL',
      carrier: formCarrier.trim() || 'Maersk Express',
      status: formStatus,
      paymentStatus,
      payment_status: paymentStatus,
    };

    setIsSubmitting(true);
    setFormError(null);
    try {
      await createOrder(payload);
      setCreateOpen(false);
      await loadOrders();
      if (onAddOrder) {
        onAddOrder(payload);
      }
      if (onShowToast) {
        onShowToast(`Order for ${payload.customer} created successfully`);
      }
    } catch (err: any) {
      console.error('Failed to create order:', err);
      setFormError(err?.message || 'Failed to create order');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusStyles = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return 'bg-primary-fixed text-on-primary-fixed';
      case 'Processing':
        return 'bg-tertiary-fixed text-on-tertiary-fixed-variant';
      case 'Shipped':
        return 'bg-secondary-fixed text-on-secondary-fixed-variant';
      case 'Cancelled':
        return 'bg-error-container text-on-error-container';
    }
  };

  const getPaymentColor = (payment: PaymentStatus) => {
    switch (payment) {
      case 'Paid':
        return 'text-secondary';
      case 'Pending':
        return 'text-on-tertiary-fixed-variant';
      case 'Refunded':
        return 'text-on-surface-variant';
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* 1) Page Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="font-display text-2xl font-semibold text-on-surface tracking-tight truncate">
            Orders
          </h1>
          <span className="text-xs font-medium text-on-surface-variant tabular-nums whitespace-nowrap">
            {activeCount} Active
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Refresh orders"
            aria-label="Refresh orders"
            onClick={loadOrders}
            disabled={isLoading}
            className="w-10 h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            id="create-order-btn"
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg bg-secondary text-on-secondary text-sm font-semibold shadow-xs hover:bg-secondary-container active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Order</span>
          </button>
        </div>
      </div>

      {/* Global Error Banner */}
      {error && (
        <div className="p-3 rounded-lg bg-error-container/60 border border-error/30 text-on-error-container text-xs flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadOrders}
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
            id="order-search"
            type="text"
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search by Order ID or customer..."
            className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              id="clear-search"
              aria-label="Clear search"
              onClick={() => handleSearchChange('')}
              className="w-7 h-7 flex items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-low transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div
          id="status-tabs"
          role="tablist"
          aria-label="Filter orders by status"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        >
          {STATUS_TABS.map((status) => {
            const isSelected = activeStatus === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-status={status}
                onClick={() => handleFilterChange(status)}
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

      {/* 3) Order List Cards / Loading / Empty */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center text-center py-16 px-4 bg-surface-container-lowest border border-outline-variant/40 rounded-xl gap-3">
          <div className="w-8 h-8 border-2 border-secondary border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium text-on-surface-variant">Loading orders from MongoDB database...</p>
        </div>
      ) : pagedOrders.length > 0 ? (
        <div id="orders-list" className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {pagedOrders.map((order) => (
            <article
              key={order.id}
              className="order-card flex flex-col justify-between gap-3 bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 hover:border-outline-variant transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-semibold text-on-surface truncate max-w-[160px] sm:max-w-none">
                      {order.id}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${getStatusStyles(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-on-surface-variant truncate mt-1">
                    {order.customer}
                  </span>
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <span className="font-mono text-base font-semibold text-on-surface tabular-nums">
                    ${order.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className={`text-xs font-semibold ${getPaymentColor(order.paymentStatus)}`}>
                    {order.paymentStatus}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-outline-variant/30">
                <div className="flex items-center gap-2 text-xs text-on-surface-variant min-w-0">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Calendar className="w-3.5 h-3.5" />
                    {order.date}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums whitespace-nowrap">{order.itemsCount} items</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {order.status === 'Delivered' && (
                    <button
                      type="button"
                      aria-label={`Download invoice for ${order.id}`}
                      title="Download Invoice"
                      onClick={() => onShowToast?.(`Invoice for order ${order.id} ready`)}
                      className="w-9 h-9 flex items-center justify-center rounded-lg bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                    >
                      <ReceiptText className="w-4 h-4" />
                    </button>
                  )}
                  {(order.status === 'Processing' || order.status === 'Shipped') && (
                    <button
                      type="button"
                      aria-label={`Track shipment for ${order.id}`}
                      title="Track Shipment"
                      onClick={() => handleOpenDetails(order)}
                      className="w-9 h-9 flex items-center justify-center rounded-lg bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                    >
                      <Truck className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenDetails(order)}
                    className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold hover:bg-surface-container transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>View</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div
          id="empty-state"
          className="flex flex-col items-center justify-center text-center bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-10 gap-3"
        >
          <div className="w-12 h-12 rounded-xl bg-secondary-fixed text-on-secondary-fixed-variant flex items-center justify-center">
            <PackageCheck className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-semibold text-on-surface">
            {orders.length === 0 ? 'No orders in database' : 'No matching orders'}
          </h2>
          <p className="text-xs text-on-surface-variant max-w-xs">
            {orders.length === 0
              ? 'Your MongoDB database does not have any orders yet. Click "Create Order" above to place one.'
              : 'Try adjusting your search or status filter to find what you are looking for.'}
          </p>
          {orders.length > 0 && (
            <button
              type="button"
              id="reset-filters-btn"
              onClick={() => {
                setSearchQuery('');
                setActiveStatus('All');
                setCurrentPage(1);
              }}
              className="mt-1 px-4 h-9 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold hover:bg-surface-container transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      {/* 4) Pagination Footer */}
      {filteredOrders.length > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-on-surface-variant tabular-nums">
            Page {safePage} of {totalPages} · {filteredOrders.length} orders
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

      {/* Create Order Modal */}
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
            aria-labelledby="create-order-title"
            className="w-full max-w-lg rounded-t-2xl sm:rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 id="create-order-title" className="font-display text-lg font-semibold text-on-surface">
                Create New Order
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
              <div className="flex flex-col gap-1">
                <label htmlFor="order-customer" className="text-xs font-medium text-on-surface-variant">
                  Customer Account
                </label>
                <input
                  id="order-customer"
                  type="text"
                  list="customer-options"
                  required
                  disabled={isSubmitting}
                  value={formCustomer}
                  onChange={(e) => setFormCustomer(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                />
                <datalist id="customer-options">
                  {customers.map((c) => (
                    <option key={c.id} value={c.company} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="order-amount" className="text-xs font-medium text-on-surface-variant">
                    Order Total (USD)
                  </label>
                  <input
                    id="order-amount"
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
                <div className="flex flex-col gap-1">
                  <label htmlFor="order-items" className="text-xs font-medium text-on-surface-variant">
                    Line Items
                  </label>
                  <input
                    id="order-items"
                    type="number"
                    min="1"
                    required
                    disabled={isSubmitting}
                    value={formItems}
                    onChange={(e) => setFormItems(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-mono text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="order-destination" className="text-xs font-medium text-on-surface-variant">
                    Destination Hub
                  </label>
                  <input
                    id="order-destination"
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={formDestination}
                    onChange={(e) => setFormDestination(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="order-status" className="text-xs font-medium text-on-surface-variant">
                    Initial Status
                  </label>
                  <select
                    id="order-status"
                    disabled={isSubmitting}
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as OrderStatus)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  >
                    <option value="Processing">Processing</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="order-carrier" className="text-xs font-medium text-on-surface-variant">
                  Carrier
                </label>
                <input
                  id="order-carrier"
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={formCarrier}
                  onChange={(e) => setFormCarrier(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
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
                  <span>Submit Order</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Detail Drawer / Modal (GET /orders/{order_id} connected) */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-primary/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-detail-title"
            className="w-full max-w-lg rounded-t-2xl sm:rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 id="order-detail-title" className="font-mono text-lg font-bold text-on-surface truncate max-w-[240px] sm:max-w-none">
                    {selectedOrder.id}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-md text-xs font-semibold ${getStatusStyles(
                      selectedOrder.status
                    )}`}
                  >
                    {selectedOrder.status}
                  </span>
                </div>
                <p className="text-sm text-on-surface-variant mt-0.5">{selectedOrder.customer}</p>
              </div>
              <button
                type="button"
                aria-label="Close order details"
                onClick={() => setSelectedOrder(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-surface-container-low text-xs">
              <div>
                <span className="text-on-surface-variant block">Order Total</span>
                <span className="font-mono text-base font-semibold text-on-surface tabular-nums">
                  ${selectedOrder.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div>
                <span className="text-on-surface-variant block">Payment</span>
                <span className={`font-semibold text-sm ${getPaymentColor(selectedOrder.paymentStatus)}`}>
                  {selectedOrder.paymentStatus}
                </span>
              </div>
              <div>
                <span className="text-on-surface-variant block">Destination</span>
                <span className="font-medium text-on-surface">{selectedOrder.destination}</span>
              </div>
              <div>
                <span className="text-on-surface-variant block">Carrier</span>
                <span className="font-medium text-on-surface">{selectedOrder.carrier}</span>
              </div>
            </div>

            {/* Product items list if fetched from backend */}
            {loadingDetails ? (
              <div className="flex items-center justify-center p-3 text-xs text-on-surface-variant gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Loading order item details...</span>
              </div>
            ) : detailedOrderData?.items && detailedOrderData.items.length > 0 ? (
              <div className="flex flex-col gap-1.5 p-3 rounded-lg bg-surface-container-low border border-outline-variant/30">
                <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  Order Line Items ({detailedOrderData.items.length})
                </span>
                <div className="flex flex-col divide-y divide-outline-variant/20">
                  {detailedOrderData.items.map((it: any, idx: number) => (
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

            {selectedOrder.notes && (
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {selectedOrder.notes}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                Update Fulfillment Status
              </span>
              <div className="grid grid-cols-4 gap-2">
                {(['Processing', 'Shipped', 'Delivered', 'Cancelled'] as OrderStatus[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusUpdate(selectedOrder.id, st)}
                      className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        selectedOrder.status === st
                          ? 'bg-secondary text-on-secondary shadow-xs'
                          : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/30">
              <button
                type="button"
                onClick={() => {
                  onShowToast?.(`Invoice for order ${selectedOrder.id} ready`);
                }}
                className="h-9 px-4 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold hover:bg-surface-container transition-colors cursor-pointer"
              >
                Download Invoice
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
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

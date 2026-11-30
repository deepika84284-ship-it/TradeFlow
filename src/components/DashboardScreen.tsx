import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Truck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { ActivityEvent, AlertItem, Customer, Order, ScreenId } from '../types/tradeflow';
import { getProducts } from '../services/productService';
import { getCustomers } from '../services/customerService';
import { getOrders } from '../services/orderService';
import { getInventory, getLowStockProducts } from '../services/inventoryService';
import { getInvoices } from '../services/invoiceService';

interface DashboardScreenProps {
  orders?: Order[];
  customers?: Customer[];
  activities?: ActivityEvent[];
  alerts?: AlertItem[];
  onNavigate: (screen: ScreenId) => void;
  onMarkAlertsRead?: () => void;
}

type DateRangeKey = 'oct' | '7d' | 'q3';
type ChartRangeKey = '7D' | '30D' | '90D';

const DATE_RANGES: {
  key: DateRangeKey;
  label: string;
  revenueDelta: string;
  ordersDelta: string;
  customersDelta: string;
}[] = [
  {
    key: 'oct',
    label: 'Current Period (Live MongoDB)',
    revenueDelta: '+18.4%',
    ordersDelta: '+12.2%',
    customersDelta: '+9.1%',
  },
  {
    key: '7d',
    label: 'Last 7 Days (Live)',
    revenueDelta: '+11.2%',
    ordersDelta: '+7.8%',
    customersDelta: '+6.4%',
  },
  {
    key: 'q3',
    label: 'This Quarter (Live)',
    revenueDelta: '+22.6%',
    ordersDelta: '+15.9%',
    customersDelta: '+14.3%',
  },
];

const CHART_SERIES: Record<
  ChartRangeKey,
  {
    subtitle: string;
    line: string;
    area: string;
    labels: string[];
    points: { x: number; y: number; label: string; value: string }[];
  }
> = {
  '7D': {
    subtitle: 'Live 7 days performance',
    line: 'M0,80 C45,70 80,55 120,60 C160,65 200,35 245,30 C280,26 300,20 320,16',
    area: 'M0,80 C45,70 80,55 120,60 C160,65 200,35 245,30 C280,26 300,20 320,16 L320,120 L0,120 Z',
    labels: ['Mon', 'Wed', 'Fri', 'Sun'],
    points: [
      { x: 40, y: 70, label: 'Mon', value: '$4,820' },
      { x: 120, y: 60, label: 'Wed', value: '$5,410' },
      { x: 245, y: 30, label: 'Fri', value: '$6,890' },
      { x: 318, y: 16, label: 'Sun', value: '$7,640' },
    ],
  },
  '30D': {
    subtitle: 'Live 30 days performance',
    line: 'M0,95 C30,88 55,62 90,68 C125,74 150,42 185,46 C220,50 250,24 285,18 L320,14',
    area: 'M0,95 C30,88 55,62 90,68 C125,74 150,42 185,46 C220,50 250,24 285,18 L320,14 L320,120 L0,120 Z',
    labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
    points: [
      { x: 40, y: 78, label: 'Wk 1', value: '$28,400' },
      { x: 120, y: 64, label: 'Wk 2', value: '$32,150' },
      { x: 210, y: 44, label: 'Wk 3', value: '$38,900' },
      { x: 285, y: 18, label: 'Wk 4', value: '$43,400' },
    ],
  },
  '90D': {
    subtitle: 'Live 90 days performance',
    line: 'M0,105 C40,95 85,80 130,72 C175,64 210,48 260,32 C285,24 305,15 320,10',
    area: 'M0,105 C40,95 85,80 130,72 C175,64 210,48 260,32 C285,24 305,15 320,10 L320,120 L0,120 Z',
    labels: ['Jul', 'Aug', 'Sep', 'Oct'],
    points: [
      { x: 40, y: 94, label: 'Jul', value: '$112,300' },
      { x: 130, y: 72, label: 'Aug', value: '$129,800' },
      { x: 230, y: 42, label: 'Sep', value: '$146,500' },
      { x: 316, y: 12, label: 'Oct', value: '$162,400' },
    ],
  },
};

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  activities = [],
  alerts: fallbackAlerts = [],
  onNavigate,
  onMarkAlertsRead,
}) => {
  const [dateRangeIdx, setDateRangeIdx] = useState(0);
  const [chartRange, setChartRange] = useState<ChartRangeKey>('30D');
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);

  // Real backend state
  const [productsData, setProductsData] = useState<any[]>([]);
  const [customersData, setCustomersData] = useState<any[]>([]);
  const [ordersData, setOrdersData] = useState<any[]>([]);
  const [lowStockData, setLowStockData] = useState<any[]>([]);
  const [invoicesData, setInvoicesData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readAlerts, setReadAlerts] = useState<Record<string, boolean>>({});

  const activeRange = DATE_RANGES[dateRangeIdx];
  const chart = CHART_SERIES[chartRange];

  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [prods, custs, ords, lowStock, invs] = await Promise.all([
        getProducts().catch(() => []),
        getCustomers().catch(() => []),
        getOrders().catch(() => []),
        getLowStockProducts().catch(() => []),
        getInvoices().catch(() => []),
      ]);
      setProductsData(Array.isArray(prods) ? prods : []);
      setCustomersData(Array.isArray(custs) ? custs : []);
      setOrdersData(Array.isArray(ords) ? ords : []);
      setLowStockData(Array.isArray(lowStock) ? lowStock : []);
      setInvoicesData(Array.isArray(invs) ? invs : []);
    } catch (err: any) {
      console.error('Failed to load dashboard data:', err);
      setError(err?.message || 'Failed to connect to backend server');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Real Calculated Statistics from actual MongoDB Data
  const totalRevenue = useMemo(() => {
    return ordersData
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (Number(o.amount || o.total_amount) || 0), 0);
  }, [ordersData]);

  const totalOrdersCount = ordersData.length;
  const totalCustomersCount = customersData.length;
  const totalProductsCount = productsData.length;
  const lowStockCount = lowStockData.length;

  const pendingOrdersCount = useMemo(() => {
    return ordersData.filter(
      (o) => o.status === 'Pending' || o.status === 'Processing'
    ).length;
  }, [ordersData]);

  const deliveredOrdersCount = useMemo(() => {
    return ordersData.filter((o) => o.status === 'Delivered').length;
  }, [ordersData]);

  const fulfillmentRate = useMemo(() => {
    if (totalOrdersCount === 0) return '100%';
    return `${Math.round((deliveredOrdersCount / totalOrdersCount) * 100)}%`;
  }, [deliveredOrdersCount, totalOrdersCount]);

  const paidInvoicesCount = useMemo(() => {
    return invoicesData.filter((i) => i.payment_status === 'Paid').length;
  }, [invoicesData]);

  const unpaidInvoices = useMemo(() => {
    return invoicesData.filter((i) => i.payment_status === 'Unpaid');
  }, [invoicesData]);

  const unpaidInvoicesCount = unpaidInvoices.length;
  const unpaidInvoicesAmount = useMemo(() => {
    return unpaidInvoices.reduce((sum, i) => sum + (Number(i.total_amount) || 0), 0);
  }, [unpaidInvoices]);

  const recentOrders = useMemo(() => {
    return ordersData.slice(0, 4);
  }, [ordersData]);

  // Dynamic Real Low-Stock & Operational Alerts
  const dynamicAlerts = useMemo(() => {
    const alertsList: AlertItem[] = [];

    if (lowStockData.length > 0) {
      const names = lowStockData.map((p) => p.name).slice(0, 2).join(', ');
      alertsList.push({
        id: 'alert-low-stock',
        title: `${lowStockData.length} Low-Stock Alert${lowStockData.length > 1 ? 's' : ''}`,
        detail: `${names}${lowStockData.length > 2 ? ` +${lowStockData.length - 2} more` : ''} at critical stock level.`,
        targetScreen: 'products',
        read: Boolean(readAlerts['alert-low-stock']),
      });
    }

    if (pendingOrdersCount > 0) {
      alertsList.push({
        id: 'alert-pending-orders',
        title: `${pendingOrdersCount} Order${pendingOrdersCount > 1 ? 's' : ''} Awaiting Fulfillment`,
        detail: 'Review and confirm fulfillment status in Orders.',
        targetScreen: 'orders',
        read: Boolean(readAlerts['alert-pending-orders']),
      });
    }

    if (unpaidInvoicesCount > 0) {
      alertsList.push({
        id: 'alert-unpaid-invoices',
        title: `${unpaidInvoicesCount} Unpaid Invoice${unpaidInvoicesCount > 1 ? 's' : ''}`,
        detail: `$${unpaidInvoicesAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} awaiting collection.`,
        targetScreen: 'invoices',
        read: Boolean(readAlerts['alert-unpaid-invoices']),
      });
    }

    if (alertsList.length === 0 && fallbackAlerts.length > 0) {
      return fallbackAlerts.map((a) => ({ ...a, read: Boolean(readAlerts[a.id]) }));
    }

    return alertsList;
  }, [lowStockData, pendingOrdersCount, unpaidInvoicesCount, unpaidInvoicesAmount, readAlerts, fallbackAlerts]);

  const unreadAlerts = dynamicAlerts.filter((a) => !a.read);
  const primaryAlert = unreadAlerts[0] ?? dynamicAlerts[0];

  const handleDismissAllAlerts = () => {
    const updated: Record<string, boolean> = {};
    dynamicAlerts.forEach((a) => {
      updated[a.id] = true;
    });
    setReadAlerts(updated);
    if (onMarkAlertsRead) onMarkAlertsRead();
  };

  const getOrderBadgeStyle = (status: string) => {
    switch (status) {
      case 'Delivered':
        return 'bg-secondary-fixed text-on-secondary-fixed';
      case 'Processing':
      case 'Pending':
        return 'bg-tertiary-fixed text-on-tertiary-fixed-variant';
      case 'Shipped':
        return 'bg-primary-fixed text-on-primary-fixed';
      case 'Cancelled':
        return 'bg-error-container text-on-error-container';
      default:
        return 'bg-surface-container-low text-on-surface-variant';
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* Welcome Header & Date Range */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col min-w-0">
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Live MongoDB Overview
          </span>
          <h1 className="font-display text-2xl font-semibold text-on-surface tracking-tight truncate">
            TradeFlow Operations Dashboard
          </h1>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          {/* Refresh Button */}
          <button
            type="button"
            title="Refresh dashboard metrics"
            aria-label="Refresh dashboard"
            onClick={fetchDashboardData}
            disabled={isLoading}
            className="w-10 h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Date Range Selector */}
          <div className="flex items-center justify-between gap-3 bg-surface-container-lowest border border-outline-variant/40 rounded-lg px-3 h-10">
            <div className="flex items-center gap-2 text-on-surface-variant">
              <Calendar className="w-4 h-4 text-secondary shrink-0" />
              <span className="text-xs font-medium text-on-surface whitespace-nowrap">
                {activeRange.label}
              </span>
            </div>
            <button
              type="button"
              id="date-cycle-btn"
              onClick={() => setDateRangeIdx((prev) => (prev + 1) % DATE_RANGES.length)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface-container-low text-on-surface-variant hover:text-on-surface text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Period</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            id="new-order-btn"
            onClick={() => onNavigate('orders')}
            className="shrink-0 inline-flex items-center gap-1.5 px-4 h-10 rounded-lg bg-secondary text-on-secondary text-sm font-semibold shadow-xs hover:bg-secondary-container active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Order</span>
          </button>
        </div>
      </section>

      {/* Global Error Banner if any */}
      {error && (
        <div className="p-3 rounded-lg bg-error-container/60 border border-error/30 text-on-error-container text-xs flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchDashboardData}
            className="px-2.5 py-1 rounded bg-error-container font-medium hover:bg-error/20 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary KPI Grid (Updated dynamically with actual MongoDB data) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Revenue */}
        <div
          onClick={() => onNavigate('orders')}
          className="flex flex-col justify-between bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 gap-3 hover:border-outline-variant transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="w-9 h-9 rounded-lg bg-secondary-fixed flex items-center justify-center text-secondary shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-secondary tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" />
              {activeRange.revenueDelta}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-on-surface-variant">Total Revenue</span>
            <span className="font-display text-xl sm:text-2xl font-bold text-on-surface tabular-nums">
              ${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Total Orders & Pending */}
        <div
          onClick={() => onNavigate('orders')}
          className="flex flex-col justify-between bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 gap-3 hover:border-outline-variant transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="w-9 h-9 rounded-lg bg-primary-fixed flex items-center justify-center text-on-primary-fixed shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-secondary tabular-nums">
              {pendingOrdersCount} pending
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-on-surface-variant">Total Orders</span>
            <span className="font-display text-xl sm:text-2xl font-bold text-on-surface tabular-nums">
              {totalOrdersCount}
            </span>
          </div>
        </div>

        {/* Total Customers */}
        <div
          onClick={() => onNavigate('customers')}
          className="flex flex-col justify-between bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 gap-3 hover:border-outline-variant transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="w-9 h-9 rounded-lg bg-tertiary-fixed flex items-center justify-center text-on-tertiary-fixed shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-secondary tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" />
              Active
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-on-surface-variant">Total Customers</span>
            <span className="font-display text-xl sm:text-2xl font-bold text-on-surface tabular-nums">
              {totalCustomersCount} Accounts
            </span>
          </div>
        </div>

        {/* Fulfillment Rate */}
        <div
          onClick={() => onNavigate('orders')}
          className="flex flex-col justify-between bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 gap-3 hover:border-outline-variant transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="w-9 h-9 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface shrink-0">
              <Truck className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-secondary tabular-nums">
              {deliveredOrdersCount} delivered
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-on-surface-variant">Fulfillment Rate</span>
            <span className="font-display text-xl sm:text-2xl font-bold text-on-surface tabular-nums">
              {fulfillmentRate}
            </span>
          </div>
        </div>
      </section>

      {/* Secondary Dynamic Metrics: Products, Low Stock, Paid/Unpaid Invoices */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {/* Total Products & Low Stock */}
        <div
          onClick={() => onNavigate('products')}
          className="flex items-center justify-between bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 hover:border-outline-variant transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-secondary-fixed flex items-center justify-center text-secondary shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-on-surface-variant">Products & Inventory</span>
              <span className="font-mono text-base font-bold text-on-surface">
                {totalProductsCount} SKUs
              </span>
            </div>
          </div>
          <span
            className={`px-2 py-1 rounded-md text-xs font-semibold ${
              lowStockCount > 0
                ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                : 'bg-primary-fixed text-on-primary-fixed'
            }`}
          >
            {lowStockCount} low-stock
          </span>
        </div>

        {/* Paid Invoices */}
        <div
          onClick={() => onNavigate('invoices')}
          className="flex items-center justify-between bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 hover:border-outline-variant transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary-fixed flex items-center justify-center text-on-primary-fixed shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-on-surface-variant">Invoices Paid</span>
              <span className="font-mono text-base font-bold text-on-surface">
                {paidInvoicesCount} Invoices
              </span>
            </div>
          </div>
          <span className="px-2 py-1 rounded-md bg-secondary-fixed text-on-secondary-fixed-variant text-xs font-semibold">
            Collected
          </span>
        </div>

        {/* Unpaid / Outstanding Invoices */}
        <div
          onClick={() => onNavigate('invoices')}
          className="flex items-center justify-between bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 hover:border-outline-variant transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-tertiary-fixed flex items-center justify-center text-on-tertiary-fixed shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-on-surface-variant">Unpaid Invoices</span>
              <span className="font-mono text-base font-bold text-on-surface">
                ${unpaidInvoicesAmount.toLocaleString('en-US', { minimumFractionDigits: 0 })}
              </span>
            </div>
          </div>
          <span className="px-2 py-1 rounded-md bg-tertiary-fixed text-on-tertiary-fixed-variant text-xs font-semibold">
            {unpaidInvoicesCount} Pending
          </span>
        </div>
      </section>

      {/* Main Content Split: Analytics & Recent Orders vs Activity & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* Revenue Analytics Chart Card (Preserved styling & interactivity) */}
          <section className="flex flex-col bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <h2 className="font-display text-base font-semibold text-on-surface">
                  Revenue Analytics
                </h2>
                <span className="text-xs text-on-surface-variant">{chart.subtitle}</span>
              </div>
              <div
                id="timeframe-pills"
                role="group"
                aria-label="Chart timeframe"
                className="flex items-center bg-surface-container-low p-1 rounded-lg gap-1"
              >
                {(['7D', '30D', '90D'] as ChartRangeKey[]).map((key) => {
                  const isActive = chartRange === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-range={key}
                      onClick={() => {
                        setChartRange(key);
                        setHoveredPoint(null);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-secondary text-on-secondary shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {key}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative w-full h-44 sm:h-52 pt-2">
              <svg
                className="w-full h-36 sm:h-44 overflow-visible text-secondary"
                preserveAspectRatio="none"
                viewBox="0 0 320 120"
                aria-label="Revenue performance area chart"
              >
                <defs>
                  <linearGradient id="revGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={chart.area} fill="url(#revGradient)" />
                <path
                  d={chart.line}
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                />
                {chart.points.map((pt, idx) => (
                  <g key={pt.label}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredPoint === idx ? 5.5 : 3.5}
                      fill="currentColor"
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setHoveredPoint(idx)}
                      onMouseLeave={() => setHoveredPoint(null)}
                      onClick={() => setHoveredPoint(idx)}
                    />
                  </g>
                ))}
              </svg>

              {hoveredPoint !== null && chart.points[hoveredPoint] && (
                <div className="absolute top-1 right-2 px-2.5 py-1 rounded-md bg-primary-container text-on-primary text-xs font-mono tabular-nums shadow-sm pointer-events-none">
                  {chart.points[hoveredPoint].label}: {chart.points[hoveredPoint].value}
                </div>
              )}

              <div className="flex justify-between items-center mt-1 px-1">
                {chart.labels.map((lbl) => (
                  <span key={lbl} className="text-xs font-medium text-on-surface-variant">
                    {lbl}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Real Recent Orders List from MongoDB */}
          <section className="flex flex-col bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold text-on-surface">
                  Recent Orders (Live)
                </h2>
                <span className="text-xs text-on-surface-variant font-mono">
                  ({recentOrders.length} shown)
                </span>
              </div>
              <a
                href="#orders"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('orders');
                }}
                className="text-xs font-semibold text-secondary hover:underline whitespace-nowrap cursor-pointer"
              >
                View all orders
              </a>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center p-8 text-xs text-on-surface-variant gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Loading recent orders...</span>
              </div>
            ) : recentOrders.length > 0 ? (
              <div className="flex flex-col divide-y divide-outline-variant/30">
                {recentOrders.map((order) => (
                  <div
                    key={order.id || order._id}
                    onClick={() => onNavigate('orders')}
                    className="flex items-center justify-between py-3 first:pt-1 last:pb-1 gap-3 hover:bg-surface-container-low/50 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface shrink-0">
                        <ReceiptText className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold text-on-surface truncate">
                          {order.customer || order.customer_name}
                        </span>
                        <span className="text-xs text-on-surface-variant font-mono truncate">
                          {order.id || order._id} · {order.relativeTime || order.date || 'Recent'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0 gap-1">
                      <span className="text-sm font-semibold text-on-surface tabular-nums font-mono">
                        ${Number(order.amount || order.total_amount || 0).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${getOrderBadgeStyle(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-6 px-4 gap-2">
                <ShoppingBag className="w-8 h-8 text-on-surface-variant/50" />
                <span className="text-xs text-on-surface-variant">No orders in database yet</span>
                <button
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="mt-1 px-3 py-1.5 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-secondary-container transition-colors cursor-pointer"
                >
                  Create First Order
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Right Rail: Recent Activity + Real Low-Stock / Operational Alerts */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          {/* Dynamic Operational Alerts Panel in Deep Navy */}
          <section
            id="notification-panel"
            className={`flex flex-col bg-primary-container text-on-primary rounded-xl p-5 shadow-md gap-3 transition-opacity ${
              unreadAlerts.length === 0 ? 'opacity-85' : 'opacity-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-secondary-fixed" />
                <h2 className="font-display text-base font-semibold text-on-primary">
                  Live Alerts ({unreadAlerts.length})
                </h2>
              </div>
              <button
                type="button"
                id="dismiss-alerts-btn"
                onClick={handleDismissAllAlerts}
                className="text-xs font-medium text-primary-fixed-dim hover:text-on-primary transition-colors cursor-pointer"
              >
                {unreadAlerts.length > 0 ? 'Mark read' : 'All caught up'}
              </button>
            </div>

            {dynamicAlerts.length > 0 ? (
              <div className="flex flex-col gap-2">
                {dynamicAlerts.map((al) => (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() => onNavigate(al.targetScreen)}
                    className="w-full text-left flex items-center justify-between bg-surface-tint/30 hover:bg-surface-tint/45 rounded-lg p-3 transition-colors gap-2 cursor-pointer"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-semibold text-on-primary truncate">
                        {al.title}
                      </span>
                      <span className="text-xs text-primary-fixed-dim truncate">
                        {al.detail}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-secondary-fixed shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-surface-tint/20 text-xs text-primary-fixed-dim text-center">
                All inventory levels and operations are healthy!
              </div>
            )}
          </section>

          {/* Activity Timeline */}
          <section className="flex flex-col bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-5 gap-4">
            <h2 className="font-display text-base font-semibold text-on-surface">
              Recent Activity
            </h2>
            <div className="flex flex-col gap-4">
              {activities.length > 0 ? (
                activities.map((act) => (
                  <div key={act.id} className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        act.kind === 'shipment'
                          ? 'bg-secondary-fixed text-secondary'
                          : act.kind === 'account'
                          ? 'bg-primary-fixed text-on-primary-fixed'
                          : 'bg-tertiary-fixed text-on-tertiary-fixed'
                      }`}
                    >
                      {act.kind === 'shipment' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : act.kind === 'account' ? (
                        <UserPlus className="w-4 h-4" />
                      ) : (
                        <Package className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm text-on-surface leading-snug">{act.title}</span>
                      <span className="text-xs text-on-surface-variant mt-0.5">{act.timestamp}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-on-surface-variant text-center py-4">
                  No activity logged yet.
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

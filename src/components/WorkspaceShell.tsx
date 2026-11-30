import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Package,
  ReceiptText,
  RotateCcw,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ASSET_IMAGES } from '../data/initialData';
import { resendVerificationEmail } from '../services/authService';
import { AlertItem, Customer, Order, Product, ScreenId } from '../types/tradeflow';
import { TeamRolesModal } from './TeamRolesModal';
import { TradeFlowMark } from './TradeFlowLogo';

export type WorkspaceScreenId = Exclude<ScreenId, 'landing' | 'login' | 'signup'>;

interface WorkspaceShellProps {
  activeScreen: WorkspaceScreenId;
  onNavigate: (screen: ScreenId) => void;
  alerts: AlertItem[];
  onMarkAlertsRead: () => void;
  orders: Order[];
  products: Product[];
  customers: Customer[];
  onResetDemoData: () => void;
  onLogout?: () => void;
  onShowToast?: (msg: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: WorkspaceScreenId;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'orders', label: 'Orders', icon: ReceiptText },
  { id: 'invoices', label: 'Invoices', icon: FileText },
];

const SCREEN_TITLES: Record<WorkspaceScreenId, string> = {
  dashboard: 'Dashboard',
  customers: 'Customers',
  products: 'Products',
  orders: 'Orders',
  invoices: 'Invoices',
};

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  activeScreen,
  onNavigate,
  alerts,
  onMarkAlertsRead,
  orders,
  products,
  customers,
  onResetDemoData,
  onLogout,
  onShowToast,
  children,
}) => {
  const { firebaseUser, userProfile, role, permissions, refreshEmailVerification } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [verifyingAction, setVerifyingAction] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const displayName =
    userProfile?.full_name || firebaseUser?.displayName || 'TradeFlow User';
  const displaySubtitle =
    userProfile?.company_name ||
    userProfile?.email ||
    firebaseUser?.email ||
    firebaseUser?.phoneNumber ||
    'TradeFlow Workspace';
  const userInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'TF';
  const showVerifyBanner =
    Boolean(firebaseUser) &&
    !firebaseUser?.emailVerified &&
    Boolean(firebaseUser?.email) &&
    (userProfile?.auth_provider === 'password' ||
      firebaseUser?.providerData?.some((p) => p.providerId === 'password'));

  const handleResendVerification = async () => {
    setVerifyingAction(true);
    try {
      await resendVerificationEmail();
      onShowToast?.('Verification email sent. Check your inbox.');
    } catch (err: any) {
      onShowToast?.(err?.message || 'Failed to send verification email.');
    } finally {
      setVerifyingAction(false);
    }
  };

  const handleCheckVerification = async () => {
    setVerifyingAction(true);
    try {
      const ok = await refreshEmailVerification();
      onShowToast?.(
        ok
          ? 'Email verified successfully!'
          : 'Not verified yet. Please click the link in your email.'
      );
    } catch (err: any) {
      onShowToast?.(err?.message || 'Unable to check verification status.');
    } finally {
      setVerifyingAction(false);
    }
  };

  const unreadCount = alerts.filter((a) => !a.read).length;

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const query = searchQuery.trim().toLowerCase();
  const matchedOrders = query
    ? orders.filter(
        (o) =>
          o.id.toLowerCase().includes(query) ||
          o.customer.toLowerCase().includes(query)
      )
    : orders.slice(0, 3);
  const matchedProducts = query
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.sku.toLowerCase().includes(query)
      )
    : products.slice(0, 2);
  const matchedCustomers = query
    ? customers.filter(
        (c) =>
          c.company.toLowerCase().includes(query) ||
          c.contact.toLowerCase().includes(query)
      )
    : customers.slice(0, 2);

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 bg-surface-container-lowest border-r border-outline-variant/40 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-outline-variant/30">
          <TradeFlowMark size="sm" />
          <div className="flex flex-col min-w-0">
            <span className="font-display font-bold text-base tracking-tight text-on-surface">
              TradeFlow
            </span>
          </div>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 px-3 py-4 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                data-path={item.id}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                className={`flex items-center gap-3 px-3 h-10 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-secondary-fixed text-on-secondary-fixed font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="p-3 border-t border-outline-variant/30 flex flex-col gap-1">
          {permissions.can_view_team && (
            <button
              type="button"
              onClick={() => setTeamModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 h-9 rounded-lg text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4 shrink-0 text-secondary" />
              <span>Team &amp; Roles</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="w-full flex items-center gap-2.5 px-3 h-9 rounded-lg text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Landing Page</span>
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-2.5 px-3 h-9 rounded-lg text-xs font-medium text-error hover:bg-error-container/50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-60 min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-surface/85 backdrop-blur-xl border-b border-outline-variant/30 pt-safe">
          <div className="max-w-7xl mx-auto h-14 sm:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden">
                <TradeFlowMark size="sm" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="lg:hidden text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant leading-tight">
                  TradeFlow
                </span>
                <span className="font-display text-base sm:text-lg font-semibold text-on-surface truncate leading-tight">
                  {SCREEN_TITLES[activeScreen]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
              <button
                type="button"
                aria-label="Global search"
                onClick={() => {
                  setSearchOpen(true);
                  setNotificationsOpen(false);
                  setProfileOpen(false);
                }}
                className="w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                <Search className="w-5 h-5" />
              </button>

              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                className="relative w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} unread alerts`}
                    className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-secondary"
                  />
                )}
              </button>

              <button
                type="button"
                aria-label="User profile"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-2 h-11 px-2 rounded-full hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                {firebaseUser?.photoURL && !avatarError ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={`${displayName} profile`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-8 h-8 rounded-full object-cover"
                  />
                ) : !avatarError && !firebaseUser ? (
                  <img
                    src={ASSET_IMAGES.sarahAvatar}
                    alt={`${displayName} profile`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-8 h-8 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center text-xs font-semibold">
                    {userInitials}
                  </div>
                )}
                <span className="hidden md:inline-flex px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold">
                  {role}
                </span>
              </button>

              {/* Notifications Popover */}
              {notificationsOpen && (
                <div className="absolute right-0 top-13 w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-surface-container-lowest border border-outline-variant/40 shadow-xl p-4 flex flex-col gap-3 z-50">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-semibold text-on-surface">
                      Operational Alerts
                    </span>
                    <button
                      type="button"
                      onClick={onMarkAlertsRead}
                      className="text-xs font-medium text-secondary hover:underline cursor-pointer"
                    >
                      {unreadCount > 0 ? 'Mark all read' : 'All caught up'}
                    </button>
                  </div>
                  <div className="flex flex-col gap-2">
                    {alerts.map((alert) => (
                      <button
                        key={alert.id}
                        type="button"
                        onClick={() => {
                          setNotificationsOpen(false);
                          onNavigate(alert.targetScreen);
                        }}
                        className={`w-full text-left p-2.5 rounded-lg transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          alert.read
                            ? 'bg-surface-container-low/60 text-on-surface-variant'
                            : 'bg-secondary-fixed/50 text-on-surface hover:bg-secondary-fixed'
                        }`}
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold truncate">{alert.title}</span>
                          <span className="text-xs text-on-surface-variant truncate">
                            {alert.detail}
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 shrink-0 text-on-surface-variant" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Profile Popover */}
              {profileOpen && (
                <div className="absolute right-0 top-13 w-72 rounded-xl bg-surface-container-lowest border border-outline-variant/40 shadow-xl p-4 flex flex-col gap-3 z-50">
                  <div className="flex flex-col gap-1 border-b border-outline-variant/30 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-on-surface truncate">
                        {displayName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold shrink-0">
                        {role}
                      </span>
                    </div>
                    <span className="text-xs text-on-surface-variant truncate">
                      {displaySubtitle}
                    </span>
                    {firebaseUser?.email && (
                      <span className="text-[11px] text-on-surface-variant flex items-center gap-1 mt-0.5">
                        {firebaseUser.emailVerified ? (
                          <>
                            <MailCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700 font-medium">Email verified</span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span className="text-amber-700 font-medium">Email unverified</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    {permissions.can_view_team && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          setTeamModalOpen(true);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-on-surface hover:bg-surface-container-low flex items-center gap-2 cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-secondary" />
                        <span>Team &amp; Role Permissions</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onNavigate('landing');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-on-surface hover:bg-surface-container-low flex items-center gap-2 cursor-pointer"
                    >
                      <Home className="w-4 h-4 text-on-surface-variant" />
                      <span>Return to Landing Page</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onResetDemoData();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-on-surface hover:bg-surface-container-low flex items-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 text-on-surface-variant" />
                      <span>Reset Sample Workspace Data</span>
                    </button>
                    {onLogout && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onLogout();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-error hover:bg-error-container/50 flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-10">
          {showVerifyBanner && (
            <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Your email <span className="font-semibold">{firebaseUser?.email}</span> is not
                  verified yet. Check your inbox for the Firebase verification link.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={verifyingAction}
                  onClick={handleResendVerification}
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-60"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  disabled={verifyingAction}
                  onClick={handleCheckVerification}
                  className="px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  Refresh Status
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (matches Stitch mobile_tab shell & prompt.txt XPaths) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 pb-safe bg-surface/90 backdrop-blur-xl border-t border-outline-variant/30"
      >
        <div className="grid grid-cols-4 items-center h-16 px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                data-path={item.id}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-1 min-w-[44px] min-h-[44px] px-2 transition-colors ${
                  isActive
                    ? 'text-secondary font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-none whitespace-nowrap">{item.label}</span>
              </a>
            );
          })}
        </div>
      </nav>

      {/* Global Quick Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-primary/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick workspace search"
            className="w-full max-w-lg rounded-xl bg-surface-container-lowest border border-outline-variant/40 shadow-xl overflow-hidden flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 h-12 border-b border-outline-variant/30">
              <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to orders, SKUs, or customers..."
                className="flex-1 bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 max-h-80 overflow-y-auto flex flex-col gap-3">
              {matchedOrders.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="px-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Orders
                  </span>
                  {matchedOrders.slice(0, 3).map((order) => (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        onNavigate('orders');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-surface-container-low flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-medium text-on-surface">
                        <span className="font-mono">{order.id}</span> · {order.customer}
                      </span>
                      <span className="font-mono tabular-nums text-on-surface-variant">
                        ${order.amount.toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {matchedCustomers.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="px-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Customers
                  </span>
                  {matchedCustomers.slice(0, 3).map((cust) => (
                    <button
                      key={cust.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        onNavigate('customers');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-surface-container-low flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-medium text-on-surface">{cust.company}</span>
                      <span className="text-on-surface-variant">{cust.contact}</span>
                    </button>
                  ))}
                </div>
              )}

              {matchedProducts.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="px-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Products
                  </span>
                  {matchedProducts.slice(0, 3).map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        onNavigate('products');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-surface-container-low flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-medium text-on-surface">{prod.name}</span>
                      <span className="font-mono text-on-surface-variant">{prod.sku}</span>
                    </button>
                  ))}
                </div>
              )}

              {matchedOrders.length === 0 &&
                matchedCustomers.length === 0 &&
                matchedProducts.length === 0 && (
                  <div className="py-6 text-center text-xs text-on-surface-variant">
                    No matching orders, customers, or SKUs found.
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
      <TeamRolesModal
        open={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        onShowToast={(msg) => onShowToast?.(msg)}
      />
    </div>
  );
};

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { BackendTest } from './components/BackendTest';
import { CustomersScreen } from './components/CustomersScreen';
import { DashboardScreen } from './components/DashboardScreen';
import { InvoicesScreen } from './components/InvoicesScreen';
import { LandingPage } from './components/LandingPage';
import { OrdersScreen } from './components/OrdersScreen';
import { ProductsScreen } from './components/ProductsScreen';
import { WorkspaceScreenId, WorkspaceShell } from './components/WorkspaceShell';
import { useAuth } from './context/AuthContext';
import {
  INITIAL_ACTIVITIES,
  INITIAL_ALERTS,
  INITIAL_CUSTOMERS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
} from './data/initialData';
import {
  ActivityEvent,
  AlertItem,
  Customer,
  Order,
  OrderStatus,
  Product,
  ProductStatus,
  ScreenId,
} from './types/tradeflow';

const STORAGE_KEYS = {
  orders: 'tradeflow_orders_v1',
  products: 'tradeflow_products_v1',
  customers: 'tradeflow_customers_v1',
  alerts: 'tradeflow_alerts_v1',
  activities: 'tradeflow_activities_v1',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const PROTECTED_SCREENS: WorkspaceScreenId[] = [
  'dashboard',
  'customers',
  'products',
  'orders',
  'invoices',
];

function isProtectedScreen(screen: ScreenId): screen is WorkspaceScreenId {
  return PROTECTED_SCREENS.includes(screen as WorkspaceScreenId);
}

function getScreenFromHash(): ScreenId {
  const hash = window.location.hash.replace('#', '');
  if (
    hash === 'login' ||
    hash === 'signup' ||
    hash === 'dashboard' ||
    hash === 'customers' ||
    hash === 'products' ||
    hash === 'orders' ||
    hash === 'invoices'
  ) {
    return hash;
  }
  return 'landing';
}

function computeProductStatus(stock: number, maxStock: number): ProductStatus {
  if (stock <= 0) return 'out-of-stock';
  if (stock / Math.max(1, maxStock) <= 0.2) return 'low-stock';
  return 'in-stock';
}

function computeInitials(company: string): string {
  const words = company.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return company.slice(0, 2).toUpperCase() || 'TF';
}

export default function App() {
  const {
    firebaseUser,
    userProfile,
    loading: authLoading,
    isAuthenticated,
    signOutUser,
  } = useAuth();

  const [screen, setScreen] = useState<ScreenId>(() => getScreenFromHash());
  const [intendedScreen, setIntendedScreen] = useState<WorkspaceScreenId | null>(null);
  const [orders, setOrders] = useState<Order[]>(() =>
    loadFromStorage(STORAGE_KEYS.orders, INITIAL_ORDERS)
  );
  const [products, setProducts] = useState<Product[]>(() =>
    loadFromStorage(STORAGE_KEYS.products, INITIAL_PRODUCTS)
  );
  const [customers, setCustomers] = useState<Customer[]>(() =>
    loadFromStorage(STORAGE_KEYS.customers, INITIAL_CUSTOMERS)
  );
  const [alerts, setAlerts] = useState<AlertItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.alerts, INITIAL_ALERTS)
  );
  const [activities, setActivities] = useState<ActivityEvent[]>(() =>
    loadFromStorage(STORAGE_KEYS.activities, INITIAL_ACTIVITIES)
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
      window.localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(products));
      window.localStorage.setItem(STORAGE_KEYS.customers, JSON.stringify(customers));
      window.localStorage.setItem(STORAGE_KEYS.alerts, JSON.stringify(alerts));
      window.localStorage.setItem(STORAGE_KEYS.activities, JSON.stringify(activities));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders, products, customers, alerts, activities]);

  useEffect(() => {
    const handleHashChange = () => {
      setScreen(getScreenFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = useCallback(
    (target: ScreenId) => {
      if (isProtectedScreen(target) && !authLoading && !isAuthenticated) {
        setIntendedScreen(target);
        setScreen('login');
        if (window.location.hash !== '#login') {
          window.history.pushState(null, '', '#login');
        }
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        return;
      }

      setScreen(target);
      const nextHash = target === 'landing' ? '' : `#${target}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash || window.location.pathname);
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [authLoading, isAuthenticated]
  );

  useEffect(() => {
    if (!authLoading && isAuthenticated && (screen === 'login' || screen === 'signup')) {
      const dest = intendedScreen || 'dashboard';
      setIntendedScreen(null);
      navigateTo(dest);
    }
  }, [authLoading, isAuthenticated, screen, intendedScreen, navigateTo]);

  const handleStartTrial = useCallback(() => {
    if (isAuthenticated) {
      navigateTo('dashboard');
      showToast('TradeFlow workspace ready.');
    } else {
      setIntendedScreen('dashboard');
      navigateTo('signup');
    }
  }, [isAuthenticated, navigateTo, showToast]);

  const handleOpenSignIn = useCallback(() => {
    setIntendedScreen('dashboard');
    navigateTo('login');
  }, [navigateTo]);

  const handleAuthSuccess = useCallback(() => {
    const dest = intendedScreen || 'dashboard';
    setIntendedScreen(null);
    setScreen(dest);
    window.history.pushState(null, '', `#${dest}`);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [intendedScreen]);

  const handleLogout = useCallback(async () => {
    await signOutUser();
    setIntendedScreen(null);
    setScreen('login');
    window.history.pushState(null, '', '#login');
    showToast('Signed out of TradeFlow.');
  }, [signOutUser, showToast]);

  const handleAddOrder = useCallback(
    (orderData: Omit<Order, 'id' | 'date' | 'relativeTime'>) => {
      const nextNum = 8493 + orders.length;
      const newOrder: Order = {
        ...orderData,
        id: `#TF-${nextNum}`,
        date: 'Oct 25, 2024',
        relativeTime: 'Just now',
      };
      setOrders((prev) => [newOrder, ...prev]);
      setActivities((prev) => [
        {
          id: `act-${Date.now()}`,
          title: `New order ${newOrder.id} created for ${newOrder.customer}`,
          timestamp: 'Just now',
          kind: 'shipment',
        },
        ...prev.slice(0, 4),
      ]);
      showToast(`Created order ${newOrder.id}`);
    },
    [orders.length, showToast]
  );

  const handleUpdateOrderStatus = useCallback(
    (orderId: string, nextStatus: OrderStatus) => {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            status: nextStatus,
            paymentStatus:
              nextStatus === 'Cancelled'
                ? 'Refunded'
                : nextStatus === 'Processing'
                ? 'Pending'
                : 'Paid',
          };
        })
      );
      showToast(`Order ${orderId} marked ${nextStatus}`);
    },
    [showToast]
  );

  const handleSaveProduct = useCallback(
    (productData: Omit<Product, 'id' | 'status'>, existingId?: string) => {
      const status = computeProductStatus(productData.stock, productData.maxStock);
      if (existingId) {
        setProducts((prev) =>
          prev.map((p) => (p.id === existingId ? { ...p, ...productData, status } : p))
        );
        showToast(`Updated ${productData.sku}`);
      } else {
        const newProd: Product = {
          ...productData,
          id: `prod-${Date.now()}`,
          status,
        };
        setProducts((prev) => [newProd, ...prev]);
        setActivities((prev) => [
          {
            id: `act-${Date.now()}`,
            title: `${newProd.sku} added to ${newProd.warehouse}`,
            timestamp: 'Just now',
            kind: 'inventory',
          },
          ...prev.slice(0, 4),
        ]);
        showToast(`Added ${newProd.name}`);
      }
    },
    [showToast]
  );

  const handleDeleteProduct = useCallback(
    (productId: string) => {
      const target = products.find((p) => p.id === productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      if (target) showToast(`Removed ${target.sku}`);
    },
    [products, showToast]
  );

  const handleSaveCustomer = useCallback(
    (
      custData: Omit<Customer, 'id' | 'initials' | 'totalSpent' | 'ordersCount'>,
      existingId?: string
    ) => {
      const initials = computeInitials(custData.company);
      if (existingId) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === existingId ? { ...c, ...custData, initials } : c))
        );
        showToast(`Updated ${custData.company}`);
      } else {
        const newCust: Customer = {
          ...custData,
          id: `cust-${Date.now()}`,
          initials,
          totalSpent: 0,
          ordersCount: 0,
        };
        setCustomers((prev) => [newCust, ...prev]);
        setActivities((prev) => [
          {
            id: `act-${Date.now()}`,
            title: `New enterprise account: ${newCust.company}`,
            timestamp: 'Just now',
            kind: 'account',
          },
          ...prev.slice(0, 4),
        ]);
        showToast(`Added ${newCust.company}`);
      }
    },
    [showToast]
  );

  const handleMarkAlertsRead = useCallback(() => {
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
    showToast('All operational alerts marked as read');
  }, [showToast]);

  const handleResetDemoData = useCallback(() => {
    setOrders(INITIAL_ORDERS);
    setProducts(INITIAL_PRODUCTS);
    setCustomers(INITIAL_CUSTOMERS);
    setAlerts(INITIAL_ALERTS);
    setActivities(INITIAL_ACTIVITIES);
    showToast('Workspace reset to default TradeFlow sample data');
  }, [showToast]);

  const activeWorkspaceScreen: WorkspaceScreenId = isProtectedScreen(screen)
    ? screen
    : 'dashboard';

  return (
    <>
      {screen === 'landing' ? (
        <LandingPage
          onStartTrial={handleStartTrial}
          onShowToast={showToast}
          isAuthenticated={isAuthenticated}
          userDisplayName={userProfile?.full_name || firebaseUser?.displayName || undefined}
          onOpenSignIn={handleOpenSignIn}
          onLogout={handleLogout}
        />
      ) : authLoading ? (
        <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-3 text-on-surface">
          <Loader2 className="w-7 h-7 animate-spin text-secondary" />
          <p className="text-sm font-medium text-on-surface-variant">
            Verifying TradeFlow session...
          </p>
        </div>
      ) : !isAuthenticated ? (
        <AuthScreen
          initialMode={screen === 'signup' ? 'signup' : 'login'}
          redirectNotice={
            isProtectedScreen(screen)
              ? 'Authentication required. Please sign in to access your TradeFlow workspace.'
              : null
          }
          onAuthSuccess={handleAuthSuccess}
          onBackToLanding={() => navigateTo('landing')}
          onShowToast={showToast}
        />
      ) : (
        <WorkspaceShell
          activeScreen={activeWorkspaceScreen}
          onNavigate={navigateTo}
          alerts={alerts}
          onMarkAlertsRead={handleMarkAlertsRead}
          orders={orders}
          products={products}
          customers={customers}
          onResetDemoData={handleResetDemoData}
          onLogout={handleLogout}
          onShowToast={showToast}
        >
          {activeWorkspaceScreen === 'dashboard' && (
            <DashboardScreen
              orders={orders}
              customers={customers}
              activities={activities}
              alerts={alerts}
              onNavigate={navigateTo}
              onMarkAlertsRead={handleMarkAlertsRead}
            />
          )}
          {activeWorkspaceScreen === 'orders' && (
            <OrdersScreen
              orders={orders}
              customers={customers}
              onAddOrder={handleAddOrder}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onShowToast={showToast}
            />
          )}
          {activeWorkspaceScreen === 'products' && (
            <ProductsScreen
              products={products}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
            />
          )}
          {activeWorkspaceScreen === 'customers' && (
            <CustomersScreen customers={customers} onSaveCustomer={handleSaveCustomer} />
          )}
          {activeWorkspaceScreen === 'invoices' && (
            <InvoicesScreen
              orders={orders}
              customers={customers}
              onShowToast={showToast}
            />
          )}
        </WorkspaceShell>
      )}

      {/* Non-intrusive Backend Connection Status */}
      <BackendTest />

      {/* Non-intrusive Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${
            screen === 'landing' ? 'bottom-5' : 'bottom-20 lg:bottom-6'
          } left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-xs sm:text-sm font-medium shadow-xl flex items-center gap-2.5 max-w-[calc(100vw-2rem)]`}
        >
          <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </>
  );
}

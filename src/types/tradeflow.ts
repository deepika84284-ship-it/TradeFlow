export type ScreenId =
  | 'landing'
  | 'login'
  | 'signup'
  | 'dashboard'
  | 'customers'
  | 'products'
  | 'orders'
  | 'invoices';

export type UserRole = 'Admin' | 'Manager' | 'Staff';

export interface UserPermissions {
  can_view_workspace: boolean;
  can_create_orders: boolean;
  can_adjust_stock: boolean;
  can_manage_catalog: boolean;
  can_manage_customers: boolean;
  can_manage_invoices: boolean;
  can_update_order_status: boolean;
  can_view_team: boolean;
  can_delete_records: boolean;
  can_manage_roles: boolean;
}

export interface UserProfile {
  id: string;
  firebase_uid: string;
  full_name: string;
  name?: string;
  email: string;
  phone_number?: string;
  company_name?: string;
  role: UserRole;
  active: boolean;
  email_verified: boolean;
  auth_provider?: string;
  permissions?: UserPermissions;
  created_at?: string;
  updated_at?: string;
}

export type InvoicePaymentStatus = 'Paid' | 'Unpaid';

export interface InvoiceItem {
  product_id?: string;
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  order_id: string;
  customer_id?: string;
  customer_name: string;
  items: InvoiceItem[];
  total_amount: number;
  payment_status: InvoicePaymentStatus;
  invoice_date: string;
  due_date: string;
  created_at?: string;
}

export type OrderStatus = 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded';

export interface Order {
  id: string;
  customer: string;
  amount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  date: string;
  relativeTime: string;
  itemsCount: number;
  destination: string;
  carrier: string;
  notes?: string;
}

export type ProductStatus = 'in-stock' | 'low-stock' | 'out-of-stock';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  maxStock: number;
  status: ProductStatus;
  imageUrl?: string;
  warehouse: string;
}

export type CustomerStatus = 'Active' | 'Pending' | 'Inactive';
export type CustomerTier = 'enterprise' | 'standard' | 'at-risk';

export interface Customer {
  id: string;
  initials: string;
  company: string;
  contact: string;
  email: string;
  totalSpent: number;
  ordersCount: number;
  status: CustomerStatus;
  tier: CustomerTier;
  region: string;
}

export interface ActivityEvent {
  id: string;
  title: string;
  timestamp: string;
  kind: 'shipment' | 'account' | 'inventory';
}

export interface AlertItem {
  id: string;
  title: string;
  detail: string;
  targetScreen: ScreenId;
  read: boolean;
}

export type UserRole = 'customer' | 'merchant' | 'admin';
export type PaymentOption = 'pay_now' | 'pay_later' | 'installment';

export interface AuthUser {
  _id?: string;
  id?: string;
  name?: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  customerId?: string;
  merchantId?: string | null;
}

export interface ScoreRecord {
  score?: number;
  value?: number;
  level?: string;
  reasons?: Array<string | { feature?: string; text?: string; value?: number; weight?: number }>;
  createdAt?: string;
  date?: string;
}

export interface CustomerRecord {
  _id?: string;
  id?: string;
  userId?: string;
  name?: string;
  email?: string;
  phone?: string;
  score?: number;
  payLaterThreshold?: number;
  boosterTasks?: BoosterTask[];
  [key: string]: unknown;
}

export interface OrderRecord {
  _id: string;
  orderNumber?: string;
  total?: number;
  customerId?: string;
  items?: OrderItem[];
  amount?: number;
  status?: string;
  paymentOption?: PaymentOption | string;
  createdAt?: string;
  returnReason?: string;
  returnStatus?: string;
  creditSnapshot?: { score?: number; level?: string; reasons?: string[] };
  [key: string]: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  title?: string;
  image?: string;
  price: number;
  qty: number;
}

export interface BoosterTask {
  key: string;
  label?: string;
  description?: string;
  completed?: boolean;
  action?: string;
  progress?: number;
  total?: number;
  boostAmount?: number;
  isPercentage?: boolean;
}

export interface InstallmentPlan {
  _id: string;
  orderId?: string;
  amount?: number;
  totalAmount?: number;
  installmentAmount?: number;
  count?: number;
  status?: string;
  installments?: Installment[];
  schedule?: Installment[];
  [key: string]: unknown;
}

export interface Installment {
  amount?: number;
  dueDate?: string;
  status?: string;
  paidAt?: string;
  index?: number;
}

export interface NotificationRecord {
  _id: string;
  title?: string;
  message?: string;
  read?: boolean;
  createdAt?: string;
  [key: string]: unknown;
}

export interface CustomerProfileResponse {
  customer: CustomerRecord;
  latestScore?: ScoreRecord | null;
  trend?: number | null;
  scoreHistory?: ScoreRecord[];
  orderStats?: Record<string, number>;
  recommendations?: string[];
  reasons?: ScoreRecord['reasons'];
  orders?: OrderRecord[];
  notifications?: NotificationRecord[];
  unreadNotifications?: number;
  installmentPlans?: InstallmentPlan[];
  boosterTasks?: BoosterTask[];
}

export interface RealtimeScoreRequest {
  cart: {
    items: Array<Pick<OrderItem, 'productId' | 'qty'> & Partial<Pick<OrderItem, 'name' | 'price'>>>;
    amount?: number;
  };
  paymentOption: PaymentOption;
  installmentConfig?: { count: number };
  payLaterDays?: number;
}

export interface RealtimeScoreResponse {
  approved: boolean;
  score: number;
  level?: string;
  reasons?: Array<string | { feature?: string; text?: string }>;
  plan?: InstallmentPreview | null;
  merchantDecisions?: MerchantPaymentDecision[];
}

export interface MerchantPaymentDecision {
  merchantId: string;
  storeName: string;
  slug?: string;
  total: number;
  eligible: boolean;
  minimumScore: number;
}

export interface InstallmentPreview {
  type: 'installment' | 'pay_later';
  interest?: number;
  total?: number;
  per?: number;
  count?: number;
  dueDays?: number;
}

export interface MerchantDashboardResponse {
  totalCustomers?: number;
  avgScore?: number;
  onTimeRate?: number;
  buckets?: { lowRisk?: number; mediumRisk?: number; highRisk?: number };
}

export interface MerchantCustomer {
  _id?: string;
  id?: string;
  customerId?: string;
  name?: string;
  email?: string;
  lastScore?: number;
  lastLevel?: string;
  [key: string]: unknown;
}

export interface MerchantCustomerDetailResponse {
  success: boolean;
  customer: MerchantCustomer;
  orders: OrderRecord[];
  scores: ScoreRecord[];
  plans: InstallmentPlan[];
}

export interface MerchantActionResponse {
  success: boolean;
  action: 'approve' | 'require_deposit' | 'hold';
  customer: MerchantCustomer;
}

export interface AdminUser {
  id: string;
  name?: string;
  email: string;
  createdAt?: string;
  lastScore?: number;
  lastScoreAt?: string;
  activePlans?: number;
}

export interface AdminUsersResponse {
  success: boolean;
  users: AdminUser[];
}

export interface ChatReply {
  text: string;
  status?: string;
  score?: ScoreRecord | null;
  trend?: number[];
  reasons?: string[];
  recommendations?: string[];
  customerId: string;
  ts: string;
}

export interface ScoringEventRecord {
  _id?: string;
  eventType?: string;
  payload?: Record<string, unknown>;
  processed?: boolean;
  processedAt?: string;
  createdAt?: string;
}

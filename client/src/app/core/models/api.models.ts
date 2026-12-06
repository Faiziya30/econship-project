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
  merchantId?: string | { storeName?: string; slug?: string };
  items?: OrderItem[];
  amount?: number;
  status?: string;
  paymentOption?: PaymentOption | string;
  createdAt?: string;
  returnReason?: string;
  returnPhotos?: string[];
  trackingId?: string;
  statusHistory?: Array<{ status: string; at: string; note?: string }>;
  lateFeeApplied?: number;
  returnStatus?: string;
  creditSnapshot?: {
    score?: number;
    level?: string;
    decision?: 'auto_approve' | 'manual_review' | 'deposit_required' | 'decline';
    reasons?: DecisionReason[];
    reservedCredit?: number;
    creditOutstanding?: number;
  };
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

export interface DeliveryAddress {
  _id?: string;
  label: string;
  recipient: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault?: boolean;
}

export interface CheckoutPricing {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
}

export interface PaymentIntentRecord {
  _id: string;
  orderGroupId: string;
  amount: number;
  status: 'requires_payment' | 'processing' | 'succeeded' | 'failed';
  method: 'card' | 'upi' | 'netbanking';
  failureReason?: string;
  expiresAt: string;
}

export interface CheckoutResponse {
  success: boolean;
  parentCheckoutId: string;
  order: OrderRecord;
  orders: OrderRecord[];
  paymentIntent?: PaymentIntentRecord | null;
  pricing: CheckoutPricing;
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
  type?: string;
  dueDate?: string;
  orderId?: string;
  amount?: number;
  totalAmount?: number;
  lateFeeApplied?: number;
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
  late?: boolean;
  lateFee?: number;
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
  couponCode?: string;
}

export interface RealtimeScoreResponse {
  approved: boolean;
  decision?: 'auto_approve' | 'manual_review' | 'deposit_required' | 'decline';
  score: number;
  level?: string;
  reasons?: Array<string | DecisionReason>;
  plan?: InstallmentPreview | null;
  pricing?: CheckoutPricing;
  coupon?: { code: string; discount: number } | null;
  merchantDecisions?: MerchantPaymentDecision[];
}

export interface MerchantPaymentDecision {
  merchantId: string;
  storeName: string;
  slug?: string;
  total: number;
  eligible: boolean;
  minimumScore: number;
  decision?: 'auto_approve' | 'manual_review' | 'deposit_required' | 'decline';
  reasons?: DecisionReason[];
  requiredDeposit?: number;
  maxEligibleAmount?: number;
  alternatives?: Array<{ paymentOption: string; label: string }>;
}

export interface DecisionReason {
  code: string;
  message: string;
  severity: string;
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

export interface MerchantCreditPolicy {
  minScorePayLater: number;
  minScoreInstallment: number;
  autoAcceptAboveScore: number | null;
  requireDepositBelowScore: number | null;
  maxOrderValueForBNPL: number;
  payLaterEnabled: boolean;
  installmentEnabled: boolean;
}

export interface PolicySimulationRates {
  total: number;
  autoApprovalRate: number;
  manualReviewRate: number;
  depositRequiredRate: number;
  declineRate: number;
  estimatedDefaultRisk: number;
  decisions: Record<string, number>;
}

export interface MerchantCustomer {
  _id?: string;
  id?: string;
  customerId?: string;
  name?: string;
  email?: string;
  lastScore?: number;
  lastLevel?: string;
  tag?: 'Trusted' | 'Watch' | 'Blocked';
  notes?: string;
  blocked?: boolean;
  orderCount?: number;
  lifetimeValue?: number;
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
  isActive?: boolean;
  suspensionReason?: string;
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

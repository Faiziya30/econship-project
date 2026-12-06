import { Injectable } from '@angular/core';
import {
  CustomerProfileResponse,
  InstallmentPlan,
  NotificationRecord,
  OrderRecord
} from '../../core/models/api.models';

export interface DashboardSignal {
  label: string;
  detail: string;
  progress: number;
  completed: boolean;
}

export interface DashboardData {
  score: number;
  previousScore: number;
  trend: number[];
  trendYear: number[];
  orders: OrderRecord[];
  plans: InstallmentPlan[];
  notifications: NotificationRecord[];
  signals: DashboardSignal[];
  sample: {
    score: boolean;
    trend: boolean;
    orders: boolean;
    plans: boolean;
    notifications: boolean;
    signals: boolean;
  };
}

const SAMPLE_TREND = [57, 60, 62, 64, 69, 72];
const SAMPLE_YEAR_TREND = [48, 50, 52, 53, 55, 57, 60, 62, 64, 69, 71, 72];

const SAMPLE_ORDERS: OrderRecord[] = [
  { _id: 'sample-order-1', items: [{ productId: 'desk-lamp', name: 'Arc Table Lamp', price: 8499, qty: 1 }], amount: 8499, status: 'delivered', createdAt: '2026-11-28T10:00:00.000Z' },
  { _id: 'sample-order-2', items: [{ productId: 'headphones', name: 'Studio Wireless Headphones', price: 12990, qty: 1 }], amount: 12990, status: 'processing', createdAt: '2026-11-21T10:00:00.000Z' },
  { _id: 'sample-order-3', items: [{ productId: 'chair', name: 'Form Lounge Chair', price: 18450, qty: 1 }], amount: 18450, status: 'delivered', createdAt: '2026-11-12T10:00:00.000Z' },
  { _id: 'sample-order-4', items: [{ productId: 'watch', name: 'Everyday Smartwatch', price: 9999, qty: 1 }], amount: 9999, status: 'shipped', createdAt: '2026-10-29T10:00:00.000Z' },
  { _id: 'sample-order-5', items: [{ productId: 'coffee', name: 'Brew Precision Coffee Maker', price: 6990, qty: 1 }], amount: 6990, status: 'delivered', createdAt: '2026-10-14T10:00:00.000Z' },
  { _id: 'sample-order-6', items: [{ productId: 'speaker', name: 'Compact Home Speaker', price: 5490, qty: 1 }], amount: 5490, status: 'pending', createdAt: '2026-10-02T10:00:00.000Z' }
];

const SAMPLE_PLANS: InstallmentPlan[] = [
  {
    _id: 'sample-plan-1',
    orderId: 'sample-order-2',
    amount: 12990,
    totalAmount: 12990,
    installmentAmount: 4330,
    count: 3,
    status: 'active',
    installments: [
      { amount: 4330, status: 'paid', dueDate: '2026-10-21T10:00:00.000Z', index: 0 },
      { amount: 4330, status: 'paid', dueDate: '2026-11-21T10:00:00.000Z', index: 1 },
      { amount: 4330, status: 'pending', dueDate: '2026-12-21T10:00:00.000Z', index: 2 }
    ]
  },
  {
    _id: 'sample-plan-2',
    orderId: 'sample-order-3',
    amount: 18450,
    totalAmount: 18450,
    installmentAmount: 6150,
    count: 3,
    status: 'active',
    installments: [
      { amount: 6150, status: 'paid', dueDate: '2026-11-12T10:00:00.000Z', index: 0 },
      { amount: 6150, status: 'pending', dueDate: '2026-12-12T10:00:00.000Z', index: 1 },
      { amount: 6150, status: 'pending', dueDate: '2027-01-12T10:00:00.000Z', index: 2 }
    ]
  }
];

const SAMPLE_NOTIFICATIONS: NotificationRecord[] = [
  { _id: 'sample-note-1', title: 'Payment received', message: 'Your November installment was recorded successfully.', read: false, createdAt: '2026-12-02T10:00:00.000Z' },
  { _id: 'sample-note-2', title: 'Your score moved up', message: 'Your profile score increased by 3 points this month.', read: false, createdAt: '2026-11-30T10:00:00.000Z' },
  { _id: 'sample-note-3', title: 'Order on the way', message: 'Your Everyday Smartwatch has shipped.', read: true, createdAt: '2026-11-01T10:00:00.000Z' },
  { _id: 'sample-note-4', title: 'Profile tip', message: 'A consistent payment history can help strengthen your profile.', read: true, createdAt: '2026-10-20T10:00:00.000Z' }
];

const SAMPLE_SIGNALS: DashboardSignal[] = [
  { label: 'On-time payments', detail: 'Strong payment consistency', progress: 88, completed: true },
  { label: 'Account history', detail: 'Keep your oldest account active', progress: 68, completed: true },
  { label: 'Credit utilization', detail: 'Room to lower revolving balances', progress: 58, completed: false },
  { label: 'Profile details', detail: 'Contact details are up to date', progress: 100, completed: true },
  { label: 'Recent activity', detail: 'Regular account activity detected', progress: 72, completed: false }
];

@Injectable({ providedIn: 'root' })
export class CustomerDashboardDataService {
  resolve(profile: CustomerProfileResponse | null): DashboardData {
    const scoreHistory = profile?.scoreHistory
      ?.map((entry) => entry.score)
      .filter((score): score is number => typeof score === 'number' && Number.isFinite(score));
    const trend = scoreHistory?.length ? scoreHistory : undefined;
    const score = profile?.latestScore?.score ?? profile?.customer?.score;
    const signals = profile?.boosterTasks?.map((task) => ({
      label: task.label ?? task.key,
      detail: task.description ?? 'A profile signal from your account.',
      progress: task.completed ? 100 : task.progress ?? 0,
      completed: task.completed ?? false
    }));

    return {
      score: score ?? trend?.at(-1) ?? 72,
      previousScore: trend?.at(-2) ?? 69,
      trend: trend ?? SAMPLE_TREND,
      trendYear: scoreHistory && scoreHistory.length >= 12
        ? scoreHistory.slice(-12)
        : trend === undefined
          ? SAMPLE_YEAR_TREND
          : trend,
      orders: profile?.orders ?? SAMPLE_ORDERS,
      plans: profile?.installmentPlans ?? SAMPLE_PLANS,
      notifications: profile?.notifications ?? SAMPLE_NOTIFICATIONS,
      signals: signals ?? SAMPLE_SIGNALS,
      sample: {
        score: score === undefined && trend?.at(-1) === undefined,
        trend: trend === undefined,
        orders: profile?.orders === undefined,
        plans: profile?.installmentPlans === undefined,
        notifications: profile?.notifications === undefined,
        signals: signals === undefined
      }
    };
  }
}

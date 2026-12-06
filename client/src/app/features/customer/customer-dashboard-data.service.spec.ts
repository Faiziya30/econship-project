import { CustomerProfileResponse } from '../../core/models/api.models';
import { CustomerDashboardDataService } from './customer-dashboard-data.service';

describe('CustomerDashboardDataService', () => {
  const service = new CustomerDashboardDataService();

  it('uses score history when the API trend field is a numeric score delta', () => {
    const profile: CustomerProfileResponse = {
      customer: {},
      latestScore: { score: 76 },
      trend: 4,
      scoreHistory: [{ score: 72 }, { score: 76 }],
      orders: [],
      installmentPlans: [],
      notifications: [],
      boosterTasks: []
    };

    const data = service.resolve(profile);

    expect(data.score).toBe(76);
    expect(data.previousScore).toBe(72);
    expect(data.trend).toEqual([72, 76]);
    expect(data.sample.trend).toBeFalse();
  });

  it('uses the sample trend safely when history has not been recorded', () => {
    const data = service.resolve({
      customer: {},
      latestScore: { score: 76 },
      trend: null,
      scoreHistory: []
    });

    expect(data.score).toBe(76);
    expect(data.trend.length).toBeGreaterThan(0);
    expect(data.sample.trend).toBeTrue();
  });
});

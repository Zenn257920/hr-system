import { apiClient } from '../../lib/apiClient';
import type { DashboardToday } from '../../types';

export const dashboardApi = {
  today: (view: string) =>
    apiClient.get<DashboardToday>('/api/dashboard/today', { params: { view } }).then((r) => r.data),
};

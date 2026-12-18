import { apiClient } from '../../lib/apiClient'
import type { DashboardToday } from '../../types'

export const dashboardApi = {
  today: () => apiClient.get<DashboardToday>('/api/dashboard/today').then((r) => r.data),
}

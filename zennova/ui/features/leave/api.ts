import { apiClient } from '../../lib/apiClient'
import type { LeaveRequest, LeaveStatus, LeaveType } from '../../types'

export const leaveApi = {
  mine: () => apiClient.get<LeaveRequest[]>('/api/leave/me').then((r) => r.data),

  create: (body: { startDate: string; endDate: string; type: LeaveType; reason: string }) =>
    apiClient.post<LeaveRequest>('/api/leave', body).then((r) => r.data),

  list: (status?: LeaveStatus) =>
    apiClient.get<LeaveRequest[]>('/api/leave', { params: { status } }).then((r) => r.data),

  review: (id: number, decision: 'approve' | 'reject') =>
    apiClient.patch<LeaveRequest>(`/api/leave/${id}/${decision}`).then((r) => r.data),
}

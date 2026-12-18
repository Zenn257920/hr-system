import { apiClient } from '../../lib/apiClient'
import type { AttendanceRecord, AttendanceStatus, QrToken, ScanResult } from '../../types'

export const attendanceApi = {
  today: (status?: AttendanceStatus) =>
    apiClient.get<AttendanceRecord[]>('/api/attendance/today', { params: { status } })
      .then((r) => r.data),

  byDate: (date: string, status?: AttendanceStatus) =>
    apiClient.get<AttendanceRecord[]>('/api/attendance', { params: { date, status } })
      .then((r) => r.data),

  mine: (month: string) =>
    apiClient.get<AttendanceRecord[]>('/api/attendance/me', { params: { month } })
      .then((r) => r.data),

  scan: (token: string) =>
    apiClient.post<ScanResult>('/api/attendance/scan', { token }).then((r) => r.data),

  correct: (id: number, body: {
    checkInUtc?: string; checkOutUtc?: string; status?: AttendanceStatus; reason: string
  }) => apiClient.patch<AttendanceRecord>(`/api/attendance/${id}`, body).then((r) => r.data),

  currentQr: () =>
    apiClient.get<QrToken>('/api/qr/current').then((r) => r.data),
}

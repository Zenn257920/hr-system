import { apiClient } from '../../lib/apiClient';
import type { AttendanceRecord, AttendanceStatus, QrToken, ScanResult } from '../../types';

export const attendanceApi = {
  current: () =>
    apiClient.get<AttendanceRecord | null>('/api/attendance/me?current=1').then((r) => r.data),
  today: (status?: AttendanceStatus) =>
    apiClient
      .get<AttendanceRecord[]>('/api/attendance/today', { params: { status } })
      .then((r) => r.data),

  byDate: (date: string, status?: AttendanceStatus) =>
    apiClient
      .get<AttendanceRecord[]>('/api/attendance', { params: { date, status } })
      .then((r) => r.data),

  mine: (month: string) =>
    apiClient
      .get<AttendanceRecord[]>('/api/attendance/me', { params: { month } })
      .then((r) => r.data),

  scan: (token: string, coords?: { lat: number; lng: number }) =>
    apiClient.post<ScanResult>('/api/attendance/scan', { token, ...coords }).then((r) => r.data),

  correct: (
    id: number,
    body: {
      employeeId: number;
      workDate: string;
      checkInUtc?: string;
      checkOutUtc?: string;
      status?: AttendanceStatus;
      reason: string;
    },
  ) =>
    !id
      ? apiClient.post('/api/attendance/manual', body).then((r) => r.data)
      : apiClient.patch<AttendanceRecord>(`/api/attendance/${id}`, body).then((r) => r.data),

  currentQr: () => apiClient.get<QrToken>('/api/qr/current').then((r) => r.data),
};

// Types matching the backend DTOs (HrApi/Dtos). Defined once, used everywhere.

export type Role = 'Admin' | 'Employee' | 'Display';
export type AttendanceStatus =
  'Present' | 'Late' | 'Absent' | 'OnLeave' | 'NotCheckedIn' | 'Upcoming';
export type LeaveType = 'Annual' | 'Sick' | 'Casual' | 'Unpaid';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface CurrentUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  position: string;
  departmentName: string | null;
}

export interface LoginResponse {
  token: string;
  expiresAtUtc: string;
  user: CurrentUser;
}

export interface Employee {
  joined?: string;
  ended?: string;
  id: number;
  fullName: string;
  email: string;
  role: Role;
  position: string;
  departmentId: number | null;
  departmentName: string | null;
  shiftId: number | null;
  shiftName: string | null;
  isActive: boolean;
}

export interface Department {
  id: number;
  name: string;
}
export interface Shift {
  days?: number[];
  cutoff?: number;
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
}

export interface AttendanceRecord {
  id: number;
  employeeId: number;
  employeeName: string;
  departmentName: string | null;
  workDate: string;
  checkInUtc: string | null;
  checkOutUtc: string | null;
  status: AttendanceStatus;
  earlyMinutes?: number;
  overtimeMinutes?: number;
  missing?: boolean;
  half?: string;
  workedHours: number | null;
}

export interface QrToken {
  token: string;
  expiresAtUtc: string;
  expiresInSeconds: number;
}

export interface ScanResult {
  action: 'CheckIn' | 'CheckOut';
  message: string;
  record: AttendanceRecord;
}

export interface LeaveRequest {
  id: number;
  employeeId: number;
  employeeName: string;
  startDate: string;
  endDate: string;
  half?: string;
  units?: number;
  decision?: string;
  type: LeaveType;
  reason: string;
  status: LeaveStatus;
  createdAtUtc: string;
}

export type DashboardToday = Awaited<
  ReturnType<typeof import('@/lib/dashboard').getDashboardToday>
>;

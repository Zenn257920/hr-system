// Types matching the backend DTOs (HrApi/Dtos). Defined once, used everywhere.

export type Role = 'Admin' | 'Employee'
export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'OnLeave'
export type LeaveType = 'Annual' | 'Sick' | 'Casual' | 'Unpaid'
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected'

export interface CurrentUser {
  id: number
  fullName: string
  email: string
  role: Role
  position: string
  departmentName: string | null
}

export interface LoginResponse {
  token: string
  expiresAtUtc: string
  user: CurrentUser
}

export interface Employee {
  id: number
  fullName: string
  email: string
  role: Role
  position: string
  departmentId: number | null
  departmentName: string | null
  shiftId: number | null
  shiftName: string | null
  isActive: boolean
}

export interface Department { id: number; name: string }
export interface Shift {
  id: number; name: string; startTime: string; endTime: string; graceMinutes: number
}

export interface AttendanceRecord {
  id: number
  employeeId: number
  employeeName: string
  departmentName: string | null
  workDate: string
  checkInUtc: string | null
  checkOutUtc: string | null
  status: AttendanceStatus
  workedHours: number | null
}

export interface QrToken {
  token: string
  expiresAtUtc: string
  expiresInSeconds: number
}

export interface ScanResult {
  action: 'CheckIn' | 'CheckOut'
  message: string
  record: AttendanceRecord
}

export interface LeaveRequest {
  id: number
  employeeId: number
  employeeName: string
  startDate: string
  endDate: string
  type: LeaveType
  reason: string
  status: LeaveStatus
  createdAtUtc: string
}

export interface DailyPoint {
  date: string; present: number; late: number; absent: number; onLeave: number
}

export interface DashboardToday {
  date: string
  totalEmployees: number
  present: number
  late: number
  absent: number
  onLeave: number
  attendanceRate: number
  last7Days: DailyPoint[]
  recentCheckIns: {
    employeeId: number
    employeeName: string
    departmentName: string | null
    checkInUtc: string
    status: string
  }[]
}

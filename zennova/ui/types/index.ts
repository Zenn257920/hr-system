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
  isTeamLeader?: boolean;
  joined?: string | null;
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
  isTeamLeader?: boolean;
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

export type TaskStatus = 'To Do' | 'In Progress' | 'In Review' | 'Done' | 'Re-Develop' | 'Cancel';
export type TaskPriority = 'Low' | 'Medium' | 'High';
export type ProjectStatus = 'Active' | 'Completed' | 'Archived';

export interface Project {
  id: number;
  name: string;
  code: string;
  description: string;
  status: ProjectStatus;
  taskCount: number;
  doneCount: number;
  loggedHours: number;
  leaderIds: number[];
  leaderNames: string[];
  canCreate: boolean;
}

export interface Task {
  id: number;
  taskKey: string;
  projectId: number;
  projectName: string;
  title: string;
  description: string;
  assigneeId: number;
  assigneeName: string;
  departmentName: string | null;
  reporterId: number | null;
  reporterName: string | null;
  reportToId: number | null;
  reportToName: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  taskType: string;
  acceptance: string;
  isFrozen: boolean;
  assignedAt: string | null;
  deadline: string | null;
  estimatedHours: number;
  loggedHours: number;
}

export interface AssignableEmployee {
  id: number;
  fullName: string;
  departmentName: string | null;
  isTeamLeader: boolean;
}

export interface TimeEntry {
  id: number;
  taskId: number;
  taskTitle: string;
  projectId: number;
  projectName: string;
  employeeId: number;
  employeeName: string;
  workDate: string;
  hours: number;
  note: string;
}

export interface Timesheet {
  mode: 'week' | 'month';
  from: string;
  to: string;
  entries: TimeEntry[];
  totalHours: number;
  byTask: { id: number; name: string; hours: number }[];
  byProject: { id: number; name: string; hours: number }[];
  byEmployee: { id: number; name: string; hours: number }[];
}

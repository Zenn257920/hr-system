/**
 * Enum values are stored as integers in Postgres (EF Core default) and sent
 * as strings in JSON (JsonStringEnumConverter). This is the single mapping.
 */
export const ROLES = ['Admin', 'Employee', 'Display'] as const;
export const ATTENDANCE_STATUSES = [
  'Present',
  'Late',
  'Absent',
  'OnLeave',
  'NotCheckedIn',
  'Upcoming',
] as const;
export const LEAVE_TYPES = ['Annual', 'Sick', 'Casual', 'Unpaid'] as const;
export const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected', 'Cancelled'] as const;

export type Role = (typeof ROLES)[number];
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export type LeaveType = (typeof LEAVE_TYPES)[number];
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export function enumName<T extends readonly string[]>(values: T, stored: number): T[number] {
  return values[stored] ?? values[0];
}

/** Parses an enum name from JSON/query; undefined when absent or invalid. */
export function enumValue<T extends readonly string[]>(
  values: T,
  name: unknown,
): number | undefined {
  if (typeof name !== 'string') return undefined;
  const index = values.indexOf(name as T[number]);
  return index >= 0 ? index : undefined;
}

/** Display is a kiosk-only role: allowed only where explicitly listed. */
export function roleAllowed(role: Role, required?: Role | Role[], allowDisplay = false): boolean {
  if (required) return (Array.isArray(required) ? required : [required]).includes(role);
  return role !== 'Display' || allowDisplay;
}

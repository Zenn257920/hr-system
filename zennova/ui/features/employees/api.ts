import { apiClient } from '../../lib/apiClient';
import type { Department, Employee, Role, Shift } from '../../types';

export interface EmployeeForm {
  joined?: string;
  ended?: string;
  fullName: string;
  email: string;
  tempPassword?: string;
  role: Role;
  position: string;
  departmentId: number | null;
  shiftId: number | null;
  isActive?: boolean;
  isTeamLeader?: boolean;
}

export const employeesApi = {
  list: (search: string, departmentId?: number) =>
    apiClient
      .get<Employee[]>('/api/employees', {
        params: { search: search || undefined, departmentId },
      })
      .then((r) => r.data),

  create: (body: EmployeeForm) =>
    apiClient.post<Employee>('/api/employees', body).then((r) => r.data),

  update: (id: number, body: EmployeeForm) =>
    apiClient.put<Employee>(`/api/employees/${id}`, body).then((r) => r.data),

  deactivate: (id: number) => apiClient.delete(`/api/employees/${id}`).then((r) => r.data),

  departments: () => apiClient.get<Department[]>('/api/departments').then((r) => r.data),

  shifts: () => apiClient.get<Shift[]>('/api/shifts').then((r) => r.data),
};

import { apiClient } from '../../lib/apiClient';
import type { AssignableEmployee, Project, Task, TaskPriority, TaskStatus, TimeEntry, Timesheet } from '../../types';

export interface ProjectForm { name: string; code: string; description: string; status: string; leaderIds: number[] }
export interface TaskForm {
  projectId: number; title: string; description: string; assigneeId: number;
  status: TaskStatus; priority: TaskPriority; taskType: string;
  reportToId: number | null; isFrozen: boolean;
  deadline: string | null; estimatedHours: number;
}

export const timesheetApi = {
  projects: () => apiClient.get<Project[]>('/api/projects').then((r) => r.data),
  createProject: (body: ProjectForm) =>
    apiClient.post<Project>('/api/projects', body).then((r) => r.data),
  updateProject: (id: number, body: ProjectForm) =>
    apiClient.patch<Project>(`/api/projects/${id}`, body).then((r) => r.data),

  tasks: (params: { status?: string; projectId?: number; employeeId?: number } = {}) =>
    apiClient.get<Task[]>('/api/tasks', { params }).then((r) => r.data),
  createTask: (body: TaskForm) => apiClient.post<Task>('/api/tasks', body).then((r) => r.data),
  updateTask: (id: number, body: Partial<TaskForm>) =>
    apiClient.patch<Task>(`/api/tasks/${id}`, body).then((r) => r.data),
  deleteTask: (id: number) => apiClient.delete(`/api/tasks/${id}`).then((r) => r.data),
  acceptTask: (id: number, acceptance: 'Accepted' | 'Rejected') =>
    apiClient.patch<Task>(`/api/tasks/${id}`, { acceptance }).then((r) => r.data),
  assignableEmployees: () =>
    apiClient.get<AssignableEmployee[]>('/api/assignable-employees').then((r) => r.data),

  taskLogs: (taskId: number) =>
    apiClient.get<TimeEntry[]>(`/api/tasks/${taskId}/logs`).then((r) => r.data),
  logTime: (taskId: number, body: { workDate: string; hours: number; note: string }) =>
    apiClient.post<TimeEntry>(`/api/tasks/${taskId}/logs`, body).then((r) => r.data),
  deleteLog: (id: number) => apiClient.delete(`/api/time-logs/${id}`).then((r) => r.data),

  timesheet: (params: { mode: 'week' | 'month'; date: string; employeeId?: number }) =>
    apiClient.get<Timesheet>('/api/timesheet', { params }).then((r) => r.data),
};

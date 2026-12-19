import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, defaults, scheduled, windowFor, shiftDate } from '../lib/schedule';
import { instant, yangonToday } from '../lib/time';
import { createQrToken, validateQrToken } from '../lib/qr';
import { csv } from '../ui/lib/export';
import { totals } from '../lib/dashboard';
import { roleAllowed, ROLES } from '../lib/enums';
import type { AttendanceRecord } from '../ui/types';
const date = '2026-12-18';
const e = {
  joined: date,
  ended: null,
  days: null,
  start: '09:00',
  finish: '17:00',
  grace: 10,
  cutoff: 60,
};
const row: AttendanceRecord = {
  id: 0,
  employeeId: 1,
  employeeName: 'Lin',
  departmentName: null,
  checkInUtc: null,
  checkOutUtc: null,
  workedHours: null,
  workDate: date,
  status: 'Absent',
};
const at = (m: number) => new Date(instant(date, m));
test('future, cutoff boundary, past, approved leave', () => {
  const state = (m: number, l?: string) => calculate(e, defaults, row, l, at(m))?.status;
  assert.equal(state(-1), 'Upcoming');
  assert.equal(state(600), 'NotCheckedIn');
  assert.equal(state(601), 'Absent');
  assert.equal(state(601, 'Full'), 'OnLeave');
  assert.equal(state(601, 'AM'), 'NotCheckedIn');
});
test('employment boundaries, weekends and holidays', () => {
  assert.equal(scheduled(e, date, defaults), true);
  assert.equal(scheduled(e, '2026-12-19', defaults), false);
  assert.equal(scheduled(e, '2026-12-17', defaults), false);
  assert.equal(scheduled({ ...e, ended: '2026-12-17' }, date, defaults), false);
  assert.equal(scheduled(e, date, { ...defaults, holidays: { [date]: 'Holiday' } }), false);
});
test('Yangon midnight and grace', () => {
  assert.equal(yangonToday(new Date('2026-12-17T17:30:00Z')), date);
  assert.equal(yangonToday(new Date('2026-12-17T17:29:59Z')), '2026-12-17');
  assert.equal(windowFor(e, date, defaults).deadline, at(550).getTime());
});
test('overnight rollover, overtime and missing check-out', () => {
  const night = { ...e, start: '22:00', finish: '06:00' };
  assert.equal(shiftDate(night, defaults, at(1600)), date);
  const punch = { ...row, status: 'Present' as const, checkInUtc: at(1320).toISOString() };
  assert.equal(calculate(night, defaults, punch, undefined, at(1801))?.missing, true);
  assert.equal(
    calculate(
      night,
      defaults,
      { ...punch, checkOutUtc: at(1815).toISOString() },
      undefined,
      at(1900),
    )?.overtimeMinutes,
    15,
  );
});
test('expired QR and tampering rejected', () => {
  assert.throws(() => validateQrToken(createQrToken(-1).token), /expired/);
  assert.throws(() => validateQrToken('bad.qr'));
  validateQrToken(createQrToken().token);
});
test('spreadsheet formula protection and quoting', () => {
  assert.equal(csv([['  =5', 'a"b', '@x', 3]]), '"\'  =5","a""b","\'@x","3"');
});
test('attendance rate excludes approved leave and future staff', () => {
  const list = (['Present', 'Late', 'Absent', 'OnLeave', 'Upcoming', 'NotCheckedIn'] as const).map(
    (status) => ({ ...row, status }),
  );
  assert.equal(totals(list).attendanceRate, 50);
});

test('display role is kiosk-only', () => {
  assert.equal(ROLES.indexOf('Display'), 2);
  assert.equal(roleAllowed('Display', ['Admin', 'Display']), true); // QR current
  assert.equal(roleAllowed('Display', 'Admin'), false);
  assert.equal(roleAllowed('Display', 'Employee'), false);
  assert.equal(roleAllowed('Display'), false); // default: admin/employee APIs forbidden
  assert.equal(roleAllowed('Display', undefined, true), true); // session identity only
  assert.equal(roleAllowed('Admin'), true);
  assert.equal(roleAllowed('Employee'), true);
});

import { periodRange, summarize, validHours, validEstimate, taskStatus } from '../lib/timesheet';

test('timesheet period ranges: week Mon-Sun and month', () => {
  // 2026-12-18 is a Friday
  assert.deepEqual(periodRange('week', '2026-12-18'), { mode: 'week', from: '2026-12-14', to: '2026-12-20' });
  assert.deepEqual(periodRange('week', '2026-12-20'), { mode: 'week', from: '2026-12-14', to: '2026-12-20' }); // Sunday
  assert.deepEqual(periodRange('month', '2026-12-18'), { mode: 'month', from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(periodRange('month', '2027-02-10'), { mode: 'month', from: '2027-02-01', to: '2027-02-28' });
});

test('timesheet hour validation', () => {
  assert.equal(validHours(2.5), 2.5);
  assert.equal(validHours(24), 24);
  assert.throws(() => validHours(0));
  assert.throws(() => validHours(24.5));
  assert.throws(() => validHours('3'));
  assert.equal(validEstimate(undefined), 0);
  assert.throws(() => validEstimate(-1));
  assert.equal(taskStatus('In Progress'), 'In Progress');
  assert.throws(() => taskStatus('Doing'));
});

test('timesheet summarize totals per task/project/employee', () => {
  const entry = (over: object) => ({
    id: 1, taskId: 1, taskTitle: 'A', projectId: 1, projectName: 'P1',
    employeeId: 1, employeeName: 'E1', workDate: '2026-12-18', hours: 1, note: '', ...over,
  });
  const result = summarize([
    entry({ hours: 2.5 }),
    entry({ id: 2, hours: 1.5 }),
    entry({ id: 3, taskId: 2, taskTitle: 'B', projectId: 2, projectName: 'P2', employeeId: 2, employeeName: 'E2', hours: 3 }),
  ]);
  assert.equal(result.totalHours, 7);
  assert.deepEqual(result.byTask, [{ id: 1, name: 'A', hours: 4 }, { id: 2, name: 'B', hours: 3 }]);
  assert.deepEqual(result.byProject, [{ id: 1, name: 'P1', hours: 4 }, { id: 2, name: 'P2', hours: 3 }]);
  assert.deepEqual(result.byEmployee, [{ id: 1, name: 'E1', hours: 4 }, { id: 2, name: 'E2', hours: 3 }]);
  assert.equal(summarize([]).totalHours, 0);
});

import { canTransition } from '../lib/timesheet';

test('kanban transitions: employee works, assigner reviews', () => {
  const task = { assignee: 2, createdBy: 3 };
  const employee = { id: 2, role: 'Employee' };
  const leader = { id: 3, role: 'Employee' };
  const other = { id: 4, role: 'Employee' };
  const admin = { id: 1, role: 'Admin' };
  // Employee accepts/works only.
  assert.equal(canTransition(employee, task, 'To Do', 'In Progress'), true);
  assert.equal(canTransition(employee, task, 'Re-Develop', 'In Progress'), true);
  assert.equal(canTransition(employee, task, 'In Progress', 'In Review'), false);
  assert.equal(canTransition(employee, task, 'In Review', 'Done'), false);
  assert.equal(canTransition(employee, task, 'In Progress', 'Cancel'), false);
  // Assigner (Team Leader) reviews.
  assert.equal(canTransition(leader, task, 'In Progress', 'In Review'), true);
  assert.equal(canTransition(leader, task, 'In Review', 'Done'), true);
  assert.equal(canTransition(leader, task, 'In Review', 'Re-Develop'), true);
  assert.equal(canTransition(leader, task, 'To Do', 'Cancel'), true);
  assert.equal(canTransition(leader, task, 'In Review', 'In Progress'), false);
  // Nobody else, admin everything, legacy Pending alias.
  assert.equal(canTransition(other, task, 'To Do', 'In Progress'), false);
  assert.equal(canTransition(admin, task, 'In Review', 'Done'), true);
  assert.equal(taskStatus('Pending'), 'To Do');
});

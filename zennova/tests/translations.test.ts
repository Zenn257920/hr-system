import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';
import { formatDate, formatTime } from '../ui/lib/format';
import { labels } from '../ui/lib/messages';
import { ROLES, ATTENDANCE_STATUSES, LEAVE_STATUSES, LEAVE_TYPES } from '../lib/enums';

test('English UI messages and enum labels have Myanmar translations', () => {
  const keys = new Set<string>([
    ...ROLES,
    ...ATTENDANCE_STATUSES,
    ...LEAVE_STATUSES,
    ...LEAVE_TYPES,
    'General',
    'Attendance',
    'Leave',
    'QR and location',
    'Schedule',
    'Audit',
    'Projects',
    'My tasks',
    'Tasks',
    'Timesheet',
    'In Progress',
    'Archived',
    'Completed',
    'Active',
    'Done',
    'Add office',
    'Add holiday',
    'Add leave type',
    'Latitude',
    'Longitude',
    'Radius (m)',
    'Holiday name',
    'Leave type',
    'Day limit',
  ]);
  function collect(n: ts.Node) {
    if (ts.isStringLiteral(n)) keys.add(n.text);
    if (ts.isConditionalExpression(n)) {
      collect(n.whenTrue);
      collect(n.whenFalse);
    }
  }
  for (const path of readdirSync('ui', { recursive: true, encoding: 'utf8' }).filter((p) =>
    p.endsWith('.tsx'),
  )) {
    const tree = ts.createSourceFile(
      path,
      readFileSync('ui/' + path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(n: ts.Node) {
      if (ts.isJsxText(n) && n.text.trim()) keys.add(n.text.trim());
      if (ts.isPropertyAssignment(n) && n.name.getText() === 'label') collect(n.initializer);
      if (
        ts.isJsxExpression(n) &&
        n.expression &&
        ts.isConditionalExpression(n.expression) &&
        !ts.isJsxAttribute(n.parent)
      )
        collect(n.expression);
      if (
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        ['t', 'tell', 'setError', 'fail', 'setLoc'].includes(n.expression.text) &&
        n.arguments[0]
      )
        collect(n.arguments[0]);
      if (
        ts.isJsxAttribute(n) &&
        ['title', 'label', 'message', 'aria-label', 'subtitle', 'placeholder'].includes(
          n.name.getText(),
        ) &&
        n.initializer
      )
        collect(
          ts.isJsxExpression(n.initializer) ? (n.initializer.expression ?? n) : n.initializer,
        );
      ts.forEachChild(n, visit);
    }
    visit(tree);
  }
  const technical = [
    'you@company.local',
    'EN',
    'Zennova HR',
    'Zennova HR /',
    's',
    'h',
    'English',
    'QR',
    'CSV',
    'Excel',
    'Telegram',
    '/logo.png',
  ];
  assert.deepEqual(
    [...keys].filter(
      (k) => /[A-Za-z]/.test(k) && !technical.includes(k) && !Object.hasOwn(labels, k),
    ),
    [],
  );
  for (const [key, value] of Object.entries(labels))
    assert.deepEqual(value.match(/\{\w+\}/g), key.match(/\{\w+\}/g), key);
  for (const [english, myanmar] of Object.entries(labels))
    assert.match(myanmar, /[\u1000-\u109f]/, english);
});

test('Myanmar date labels and Yangon midnight use local time', () => {
  assert.equal(formatDate('2026-12-19', true), '၁၉ ဒီဇင်ဘာ ၂၀၂၆');
  assert.equal(formatTime('2026-12-18T17:30:00Z', true), '၀၀:၀၀');
  assert.equal(formatTime(null, true), '—');
});

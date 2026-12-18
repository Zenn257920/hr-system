'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button, Card, EmptyState, Input, PageHeader, Spinner } from '../../components/ui'
import { formatTime, todayMonth } from '../../lib/format'
import { attendanceApi } from '../attendance/api'
import { employeesApi } from '../employees/api'

/**
 * Monthly summary per employee. Built client-side from the per-day API so
 * the backend stays simple; move aggregation server-side if the team grows.
 */
export function ReportsPage() {
  const [month, setMonth] = useState(todayMonth())
  const employees = useQuery({
    queryKey: ['employees', 'report'],
    queryFn: () => employeesApi.list(''),
  })

  const daysInMonth = useMemo(() => {
    const [year, m] = month.split('-').map(Number)
    return new Date(year, m, 0).getDate()
  }, [month])

  const report = useQuery({
    queryKey: ['report', month],
    queryFn: async () => {
      const dates = Array.from({ length: daysInMonth }, (_, i) =>
        `${month}-${String(i + 1).padStart(2, '0')}`)
      const today = new Date().toISOString().slice(0, 10)
      const pastDates = dates.filter((d) => d <= today)
      const perDay = await Promise.all(pastDates.map((d) => attendanceApi.byDate(d)))
      return perDay.flat()
    },
  })

  const summary = useMemo(() => {
    if (!employees.data || !report.data) return []
    return employees.data
      .filter((e) => e.role === 'Employee')
      .map((employee) => {
        const rows = report.data.filter((r) => r.employeeId === employee.id)
        const count = (status: string) => rows.filter((r) => r.status === status).length
        const hours = rows.reduce((sum, r) => sum + (r.workedHours ?? 0), 0)
        return {
          employee,
          present: count('Present'),
          late: count('Late'),
          absent: count('Absent'),
          onLeave: count('OnLeave'),
          hours: Math.round(hours * 10) / 10,
          rows,
        }
      })
  }, [employees.data, report.data])

  function exportCsv() {
    const header = 'Employee,Department,Date,Status,CheckIn,CheckOut,WorkedHours'
    const lines = (report.data ?? []).map((r) => [
      `"${r.employeeName}"`, `"${r.departmentName ?? ''}"`, r.workDate, r.status,
      formatTime(r.checkInUtc), formatTime(r.checkOutUtc), r.workedHours ?? '',
    ].join(','))
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `attendance-${month}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const loading = employees.isLoading || report.isLoading

  return (
    <>
      <PageHeader title="Reports" subtitle="Monthly attendance summary per employee."
        action={<Button onClick={exportCsv} disabled={!report.data?.length}>Export CSV</Button>} />
      <div className="mb-4 max-w-xs">
        <Input label="Month" type="month" value={month}
          onChange={(e) => setMonth(e.target.value)} />
      </div>
      <Card className="overflow-x-auto">
        {loading ? <Spinner /> : summary.length === 0
          ? <EmptyState message="No data for this month." />
          : (
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Employee</th>
                  <th className="py-2 pr-3 font-semibold">Present</th>
                  <th className="py-2 pr-3 font-semibold">Late</th>
                  <th className="py-2 pr-3 font-semibold">Absent</th>
                  <th className="py-2 pr-3 font-semibold">On Leave</th>
                  <th className="py-2 font-semibold">Hours</th>
                </tr>
              </thead>
              <tbody>
                {summary.map(({ employee, present, late, absent, onLeave, hours }) => (
                  <tr key={employee.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-900">{employee.fullName}</p>
                      <p className="text-xs text-slate-500">{employee.departmentName ?? ''}</p>
                    </td>
                    <td className="py-3 pr-3 font-semibold text-emerald-600">{present}</td>
                    <td className="py-3 pr-3 font-semibold text-amber-600">{late}</td>
                    <td className="py-3 pr-3 font-semibold text-red-600">{absent}</td>
                    <td className="py-3 pr-3 font-semibold text-violet-600">{onLeave}</td>
                    <td className="py-3 font-semibold text-slate-700">{hours}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </Card>
    </>
  )
}

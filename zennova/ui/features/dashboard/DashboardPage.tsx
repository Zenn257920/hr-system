'use client'

import { useQuery } from '@tanstack/react-query'
import { Avatar, Card, EmptyState, PageHeader, Spinner, StatusPill } from '../../components/ui'
import { formatDate, formatTime } from '../../lib/format'
import type { AttendanceStatus } from '../../types'
import { dashboardApi } from './api'

export function DashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', 'today'],
    queryFn: dashboardApi.today,
    refetchInterval: 30_000,
  })

  if (isLoading) return <Spinner />
  if (isError || !data) return <EmptyState message="Could not load the dashboard. Is the API running?" />

  const stats = [
    { label: 'Present', value: data.present, tone: 'text-emerald-600' },
    { label: 'Late', value: data.late, tone: 'text-amber-600' },
    { label: 'Absent', value: data.absent, tone: 'text-red-600' },
    { label: 'On Leave', value: data.onLeave, tone: 'text-violet-600' },
  ]
  const maxBar = Math.max(1, ...data.last7Days.map((d) => d.present + d.late + d.absent + d.onLeave))

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`${formatDate(data.date)} · ${data.totalEmployees} employees · ${data.attendanceRate}% attendance`}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="text-center">
            <p className={`text-4xl font-extrabold ${stat.tone}`}>{stat.value}</p>
            <p className="mt-1 text-sm font-semibold text-slate-500">{stat.label}</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <h2 className="mb-4 font-bold text-slate-900">Last 7 days</h2>
          <div className="flex h-40 items-end gap-2 sm:gap-3" role="img"
            aria-label="Bar chart of attendance for the last 7 days">
            {data.last7Days.map((day) => {
              const inOffice = day.present + day.late
              return (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">{inOffice}</span>
                  <div className="flex w-full max-w-10 flex-col justify-end overflow-hidden rounded-t-lg bg-slate-100"
                    style={{ height: '100%' }}>
                    <div className="bg-amber-400" style={{ height: `${(day.late / maxBar) * 100}%` }} />
                    <div className="bg-emerald-500" style={{ height: `${(day.present / maxBar) * 100}%` }} />
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    {new Date(`${day.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' })}
                  </span>
                </div>
              )
            })}
          </div>
          <p className="mt-3 flex gap-4 text-xs text-slate-500">
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />Present</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-400" />Late</span>
          </p>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-2 font-bold text-slate-900">Recent check-ins</h2>
          {data.recentCheckIns.length === 0
            ? <EmptyState message="No check-ins yet today." />
            : (
              <ul className="divide-y divide-slate-100">
                {data.recentCheckIns.map((item) => (
                  <li key={`${item.employeeId}-${item.checkInUtc}`} className="flex items-center gap-3 py-2.5">
                    <Avatar name={item.employeeName} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{item.employeeName}</p>
                      <p className="text-xs text-slate-500">
                        {item.departmentName ?? ''} · {formatTime(item.checkInUtc)}
                      </p>
                    </div>
                    <StatusPill status={item.status as AttendanceStatus} />
                  </li>
                ))}
              </ul>
            )}
        </Card>
      </div>
    </>
  )
}

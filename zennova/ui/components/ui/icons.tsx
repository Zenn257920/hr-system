'use client'

// Small inline SVG icon set (stroke style, currentColor). No emoji icons.

type IconProps = { size?: number }

const base = (size: number) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const, 'aria-hidden': true,
})

export const IconDashboard = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></svg>
)
export const IconUsers = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><path d="M16 5a3.5 3.5 0 0 1 0 7M18.5 15.4c1.6.7 2.7 2.2 3 4.6" /></svg>
)
export const IconClock = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
)
export const IconCalendar = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
)
export const IconChart = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
)
export const IconQr = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM21 14v.01M14 21v.01M18 18h3v3h-3z" /></svg>
)
export const IconHome = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><path d="m3 11 9-8 9 8" /><path d="M5 10v10h14V10" /></svg>
)
export const IconLogout = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></svg>
)

export const IconLock = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
)

export const IconFolder = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
)
export const IconCheckSquare = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="m8 12 3 3 6-6" /></svg>
)

import { Activity, CalendarCheck, ClipboardList, LayoutDashboard, ListChecks, Settings, UserRound, Users, Handshake, type LucideIcon } from 'lucide-react'

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

export const adminNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/team', label: 'Team Members', icon: Users },
  { to: '/tasks', label: 'Tasks', icon: ClipboardList },
  { to: '/my-tasks', label: 'My Tasks', icon: ListChecks },
  { to: '/goals', label: 'Monthly Goals', icon: CalendarCheck },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export const memberNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/my-tasks', label: 'My Tasks', icon: ListChecks },
  { to: '/follow-up', label: 'Follow-up Tasks', icon: Handshake },
  { to: '/goals', label: 'Monthly Goals', icon: CalendarCheck },
  { to: '/profile', label: 'My Profile', icon: UserRound },
]

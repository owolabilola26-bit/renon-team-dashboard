import {
  Activity,
  CalendarCheck,
  ClipboardList,
  Handshake,
  LayoutDashboard,
  ListChecks,
  Settings,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** When true, only the exact path highlights (used for the dashboard at "/"). */
  end?: boolean
}

/** The administrator is also a team member, so they get My Tasks and Follow-up Tasks too. */
export const adminNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/team', label: 'Team Members', icon: Users },
  { to: '/tasks', label: 'All Tasks', icon: ClipboardList },
  { to: '/my-tasks', label: 'My Tasks', icon: ListChecks },
  { to: '/follow-up', label: 'Follow-up Tasks', icon: Handshake },
  { to: '/goals', label: 'Monthly Goals', icon: CalendarCheck },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/profile', label: 'My Profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export const memberNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/my-tasks', label: 'My Tasks', icon: ListChecks },
  { to: '/follow-up', label: 'Follow-up Tasks', icon: Handshake },
  { to: '/goals', label: 'Monthly Goals', icon: CalendarCheck },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/team', label: 'Team', icon: Users },
  { to: '/profile', label: 'My Profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
]

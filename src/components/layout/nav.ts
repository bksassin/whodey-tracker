import { CalendarDays, House, ListOrdered, Menu, Radio, Settings, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: '/' | '/schedule' | '/game-center' | '/standings' | '/more' | '/settings'
  label: string
  short?: string
  Icon: LucideIcon
  live?: boolean
}

export const PRIMARY_NAV: NavItem[] = [
  { to: '/', label: 'Home', Icon: House },
  { to: '/schedule', label: 'Schedule', Icon: CalendarDays },
  { to: '/game-center', label: 'Game Center', short: 'Game', Icon: Radio, live: true },
  { to: '/standings', label: 'Standings', Icon: ListOrdered },
  { to: '/more', label: 'More', Icon: Menu },
]

export const SETTINGS_NAV: NavItem = { to: '/settings', label: 'Settings', Icon: Settings }

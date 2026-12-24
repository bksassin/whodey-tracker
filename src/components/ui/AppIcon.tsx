import { cn } from '@/lib/cn'
import { iconPaths, pickedTeamId } from '@/lib/teamIcon'
import { useSettings } from '@/store/settings'

/** The app icon in the followed team's colors (neutral until a team is picked). Decorative. */
export function AppIcon({ size, className }: { size: number; className?: string }) {
  const teamId = useSettings(pickedTeamId)
  return <img src={iconPaths(teamId).small} alt="" width={size} height={size} decoding="async" draggable={false} className={cn('shrink-0 select-none', className)} />
}

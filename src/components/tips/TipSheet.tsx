import { Sheet } from '@/components/ui'
import { APP_NAME } from '@/lib/config'
import { useTipSheet } from '@/store/ui'
import { TipTiers } from './TipTiers'

/** "Tip the developer": one-time tips through Stripe Payment Links, opened in a new tab. */
export default function TipSheet() {
  const open = useTipSheet((s) => s.open)
  const hide = useTipSheet((s) => s.hide)
  return (
    <Sheet
      open={open}
      onClose={hide}
      title="Tip the developer"
      description={`${APP_NAME} is free, with no ads and no account. If it makes your Sundays better, you can leave a tip.`}
    >
      <TipTiers onPick={hide} />
    </Sheet>
  )
}

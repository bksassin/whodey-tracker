import type { ReactNode } from 'react'
import { Term } from '@/components/ui/Term'
import { pctText, rec2, rec3, share, type Summary } from './splits'

function Tile({ label, value, sub }: { label: ReactNode; value: string; sub: string }) {
  return (
    <div className="rounded-card border border-line bg-bg-1 p-4 shadow-card">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">{label}</p>
      <p className="mt-1 font-display text-3xl leading-none font-black text-ink-0 tabular sm:text-4xl">{value}</p>
      <p className="mt-1.5 text-xs text-ink-1 tabular">{sub}</p>
    </div>
  )
}

const pct = (n: number | null) => (n == null ? '–' : `${Math.round(n * 100)}%`)

/** Four headline records for the selected range (played games with a line). */
export function SummaryTiles({ s }: { s: Summary }) {
  const favN = s.fav.w + s.fav.l + s.fav.t
  const dogN = s.dog.w + s.dog.l + s.dog.t
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile label={<><Term id="ats">ATS</Term> record</>} value={rec3(s.ats)} sub={`Covered ${pctText(s.ats)} · pushes not counted`} />
      <Tile label={<Term id="over-under">Over / under</Term>} value={rec2(s.ou)} sub={`Overs-unders${s.ou.t ? '-pushes' : ''} · ${pct(share(s.ou))} over`} />
      <Tile label={<>As <Term id="favorite">favorite</Term></>} value={rec2(s.fav)} sub={favN ? `Won ${pct(share(s.fav))} of ${favN} straight up` : 'Not favored in this range'} />
      <Tile label={<>As <Term id="underdog">underdog</Term></>} value={rec2(s.dog)} sub={dogN ? `Won ${pct(share(s.dog))} of ${dogN} straight up` : 'Not an underdog in this range'} />
    </div>
  )
}

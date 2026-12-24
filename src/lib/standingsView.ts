// Standings tab views (?view=). 'division' is the followed team's division; links and saved
// sessions from before it was renamed say 'afc-north' and still open it.

export const STANDINGS_VIEWS = ['division', 'afc', 'nfc', 'league', 'bracket'] as const
export type StandingsView = (typeof STANDINGS_VIEWS)[number]

/** A ?view= value (or a saved one) → a known view; undefined for anything else. */
export function parseStandingsView(v: unknown): StandingsView | undefined {
  const view = v === 'afc-north' ? 'division' : v
  return STANDINGS_VIEWS.includes(view as StandingsView) ? (view as StandingsView) : undefined
}

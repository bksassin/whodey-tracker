import { useParams, useSearch } from '@tanstack/react-router'
import { ComingSoon } from '@/components/layout/ComingSoon'

export default function Game() {
  const { gameId } = useParams({ from: '/game/$gameId' })
  const { tab } = useSearch({ from: '/game/$gameId' })
  return <ComingSoon title="Game details" eyebrow={`Game ${gameId}${tab ? ` · ${tab}` : ''}`} />
}

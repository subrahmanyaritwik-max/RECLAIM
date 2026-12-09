import { getItem, type Item } from '@/lib/items'

export type EvidenceKind = 'image' | 'description' | 'location' | 'time'

export type Evidence = {
  kind: EvidenceKind
  label: string
  /** 0–100 */
  score: number
  explanation: string
}

export type LostReport = {
  title: string
  description: string
  location: string
  lostAt: string
  image: string
}

export type DemoMatch = {
  id: string
  lost: LostReport
  foundItemId: string
  /** 0–100 */
  confidence: number
  summary: string
  evidence: Evidence[]
  /** Simulated output. Replace with responses from the matching service when it is connected. */
  isDemo: true
}

export const DEMO_MATCHES: DemoMatch[] = [
  {
    id: 'demo-match-backpack',
    lost: {
      title: 'Black laptop backpack',
      description: 'Plain black backpack, padded laptop sleeve, a couple of textbooks inside. Left it after a study session.',
      location: 'Main Library · Level 2',
      lostAt: '2026-12-08T14:10:00Z',
      image: '/images/matches/owner-backpack.jpg',
    },
    foundItemId: 'demo-black-backpack',
    confidence: 91,
    summary: 'Same colour and shape, same floor of the same building, handed in about an hour after it went missing.',
    evidence: [
      { kind: 'image', label: 'Visual similarity', score: 88, explanation: 'Matte black fabric, front zip pocket and padded straps appear in both photos.' },
      { kind: 'description', label: 'Description', score: 93, explanation: 'Both mention a padded laptop sleeve and textbooks inside.' },
      { kind: 'location', label: 'Location', score: 97, explanation: 'Lost on Library Level 2; found in Level 2 quiet study.' },
      { kind: 'time', label: 'Timing', score: 86, explanation: 'Found 1 hr 10 min after the reported loss time.' },
    ],
    isDemo: true,
  },
  {
    id: 'demo-match-bottle',
    lost: {
      title: 'Navy bottle with stickers',
      description: 'Navy steel water bottle, about 750ml, covered in stickers. Probably left under my seat.',
      location: 'Lecture Theatre A',
      lostAt: '2026-12-07T10:00:00Z',
      image: '/images/matches/owner-bottle.jpg',
    },
    foundItemId: 'demo-water-bottle',
    confidence: 84,
    summary: 'Matching colour, size and stickers in the same lecture theatre on the same morning.',
    evidence: [
      { kind: 'image', label: 'Visual similarity', score: 79, explanation: 'Navy finish and sticker cluster are visible in both; angles differ.' },
      { kind: 'description', label: 'Description', score: 90, explanation: 'Both describe a navy insulated bottle, ~750ml, with stickers.' },
      { kind: 'location', label: 'Location', score: 94, explanation: 'Same room. Found in Row F, left aisle.' },
      { kind: 'time', label: 'Timing', score: 74, explanation: 'Found 1 hr 30 min later, after the next lecture started.' },
    ],
    isDemo: true,
  },
]

export function resolveMatch(match: DemoMatch): (DemoMatch & { found: Item }) | null {
  const found = getItem(match.foundItemId)
  return found ? { ...match, found } : null
}

export function getMatchesForItem(itemId: string) {
  return DEMO_MATCHES.filter((m) => m.foundItemId === itemId)
}

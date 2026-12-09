import type { CampusLocation } from '@/lib/items'

export type CampusZoneNode = {
  name: CampusLocation
  shortName: string
  /** Normalized 0-100 coordinates for the Campus Memory Map */
  x: number
  y: number
  zone: string
  hasDesk: boolean
  deskName?: string
}

export const CAMPUS_ZONES: CampusZoneNode[] = [
  { name: 'Main Library', shortName: 'Library', x: 48, y: 36, zone: 'Central Quad', hasDesk: true, deskName: 'Library Front Desk' },
  { name: 'Lecture Theatre A', shortName: 'Theatre A', x: 34, y: 24, zone: 'Central Quad', hasDesk: false },
  { name: 'Student Union', shortName: 'Union', x: 64, y: 42, zone: 'Central Quad', hasDesk: true, deskName: 'Union Info Desk' },
  { name: 'Campus Café', shortName: 'Café', x: 58, y: 58, zone: 'Central Quad', hasDesk: false },
  { name: 'Science Building', shortName: 'Science', x: 22, y: 46, zone: 'West Campus', hasDesk: false },
  { name: 'Engineering Hall', shortName: 'Engineering', x: 28, y: 70, zone: 'West Campus', hasDesk: false },
  { name: 'Sports Centre', shortName: 'Sports', x: 80, y: 26, zone: 'East Campus', hasDesk: true, deskName: 'Sports Reception' },
  { name: 'Residence Halls', shortName: 'Residences', x: 78, y: 74, zone: 'South Walk', hasDesk: true, deskName: 'Campus Security' },
]

export const CAMPUS_ROUTES: Array<[CampusLocation, CampusLocation]> = [
  ['Lecture Theatre A', 'Main Library'],
  ['Main Library', 'Student Union'],
  ['Main Library', 'Science Building'],
  ['Science Building', 'Engineering Hall'],
  ['Main Library', 'Campus Café'],
  ['Student Union', 'Campus Café'],
  ['Student Union', 'Sports Centre'],
  ['Campus Café', 'Residence Halls'],
  ['Engineering Hall', 'Campus Café'],
]

export function getCampusProximityScore(locA: string, locB: string): number {
  if (locA === locB) return 96
  const a = CAMPUS_ZONES.find((z) => z.name === locA)
  const b = CAMPUS_ZONES.find((z) => z.name === locB)
  if (!a || !b) return 45
  const dist = Math.hypot(a.x - b.x, a.y - b.y)
  // Max map diagonal is ~100; adjacent buildings (~20-30 units) score 75-86
  const score = Math.round(Math.max(20, 96 - dist * 0.85))
  return score
}

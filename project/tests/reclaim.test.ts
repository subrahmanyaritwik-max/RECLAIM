import { describe, expect, it, vi } from 'vitest'
import { resolveBetterAuthSecret } from '../lib/auth'
import { getCampusProximityScore } from '../lib/campus'
import { formatDate, formatDateTime } from '../lib/items'
import { getMatchesForItem } from '../lib/matches'
import { listPublicItems, getPublicItemById } from '../lib/services/items-service'
import { listMatches } from '../lib/services/matching-service'
import { isCloudinaryConfigured, uploadItemImage } from '../lib/cloudinary'

describe('RECLAIM AI Core Logic', () => {
  it('formats dates consistently in UTC', () => {
    expect(formatDate('2026-12-08T15:20:00Z')).toContain('2026')
    expect(formatDateTime('2026-12-08T15:20:00Z')).toContain('UTC')
    expect(getMatchesForItem('demo-black-backpack').length).toBe(1)
  })

  it('scores identical campus locations highest and adjacent buildings higher than distant ones', () => {
    const same = getCampusProximityScore('Main Library', 'Main Library')
    const near = getCampusProximityScore('Main Library', 'Lecture Theatre A')
    const far = getCampusProximityScore('Science Building', 'Residence Halls')
    expect(same).toBe(96)
    expect(near).toBeGreaterThan(far)
  })

  it('lists public items without exposing private verification or contact email fields', async () => {
    const { items } = await listPublicItems()
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      expect('contactEmail' in item).toBe(false)
      expect('secretDetails' in item).toBe(false)
    }
  })

  it('retrieves single public item and matches cleanly', async () => {
    const item = await getPublicItemById('demo-black-backpack')
    expect(item).not.toBeNull()
    expect(item?.title).toBe('Black Backpack')

    const { matches } = await listMatches('demo-black-backpack')
    expect(matches.length).toBeGreaterThan(0)
    expect(matches[0].overallConfidence).toBeGreaterThan(70)
  })

  it('rejects unsupported file types before touching Cloudinary', async () => {
    const fakeTxt = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    const res = await uploadItemImage(fakeTxt)
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.reason).toBe('invalid-file')
    }
    expect(typeof isCloudinaryConfigured()).toBe('boolean')
  })

  it('requires a strong BETTER_AUTH_SECRET in production and rejects placeholders', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('BETTER_AUTH_SECRET', '')
    expect(() => resolveBetterAuthSecret()).toThrow()

    vi.stubEnv('BETTER_AUTH_SECRET', 'replace-with-a-secure-random-32-char-secret')
    expect(() => resolveBetterAuthSecret()).toThrow()

    vi.stubEnv('BETTER_AUTH_SECRET', 'a-very-secure-production-secret-32chars-minimum')
    expect(resolveBetterAuthSecret()).toBe('a-very-secure-production-secret-32chars-minimum')
    vi.unstubAllEnvs()
  })
})

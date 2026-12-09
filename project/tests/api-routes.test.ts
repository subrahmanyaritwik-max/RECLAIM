import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { GET as getHealth } from '../app/api/health/route'
import { GET as getItems, POST as postItem } from '../app/api/items/route'
import { DELETE as deleteItem, GET as getItemById, PATCH as patchItem } from '../app/api/items/[id]/route'
import { GET as getAdmin, PATCH as patchAdmin } from '../app/api/admin/route'
import { GET as getClaims, POST as postClaim } from '../app/api/claims/route'
import { GET as getClaimById, POST as postClaimAction } from '../app/api/claims/[id]/route'
import { POST as postFlag } from '../app/api/flags/route'
import { POST as postInvestigate } from '../app/api/matches/[id]/investigate/route'

describe('RECLAIM AI API Route Guards, Privacy & Fallbacks', () => {
  it('returns service status from GET /api/health', async () => {
    const res = await getHealth()
    expect(res.status).toBe(200)
    const body = (await res.json()) as { status: string; databaseConfigured: boolean; cloudinaryConfigured: boolean }
    expect(body.status).toBe('ok')
    expect(typeof body.databaseConfigured).toBe('boolean')
    expect(typeof body.cloudinaryConfigured).toBe('boolean')
  })

  it('returns public items from GET /api/items without leaking secrets', async () => {
    const req = new NextRequest('http://localhost:3000/api/items?status=found')
    const res = await getItems(req)
    expect(res.status).toBe(200)
    const body = (await res.json()) as { items: Array<Record<string, unknown>> }
    expect(Array.isArray(body.items)).toBe(true)
    expect(body.items.length).toBeGreaterThan(0)
    for (const item of body.items) {
      expect(item.status).toBe('found')
      expect('contactEmail' in item).toBe(false)
      expect('secretDetails' in item).toBe(false)
    }
  })

  it('returns item detail without private clues and 404 on unknown id', async () => {
    const okRes = await getItemById(new NextRequest('http://localhost:3000/api/items/demo-black-backpack'), {
      params: Promise.resolve({ id: 'demo-black-backpack' }),
    })
    expect(okRes.status).toBe(200)
    const okJson = (await okRes.json()) as { item: Record<string, unknown> }
    expect('contactEmail' in okJson.item).toBe(false)
    expect('secretDetails' in okJson.item).toBe(false)

    const notFoundRes = await getItemById(new NextRequest('http://localhost:3000/api/items/nonexistent-id'), {
      params: Promise.resolve({ id: 'nonexistent-id' }),
    })
    expect(notFoundRes.status).toBe(404)
  })

  it('enforces 401 on unauthenticated item, claim, flag, and investigation mutations', async () => {
    expect((await postItem(new NextRequest('http://localhost:3000/api/items', { method: 'POST' }))).status).toBe(401)
    expect(
      (
        await patchItem(new NextRequest('http://localhost:3000/api/items/demo-black-backpack', { method: 'PATCH' }), {
          params: Promise.resolve({ id: 'demo-black-backpack' }),
        })
      ).status,
    ).toBe(401)
    expect(
      (
        await deleteItem(new NextRequest('http://localhost:3000/api/items/demo-black-backpack', { method: 'DELETE' }), {
          params: Promise.resolve({ id: 'demo-black-backpack' }),
        })
      ).status,
    ).toBe(401)
    expect((await getClaims(new NextRequest('http://localhost:3000/api/claims'))).status).toBe(401)
    expect(
      (
        await postClaim(
          new NextRequest('http://localhost:3000/api/claims', {
            method: 'POST',
            body: JSON.stringify({ itemId: 'demo-black-backpack' }),
          }),
        )
      ).status,
    ).toBe(401)
    expect(
      (
        await getClaimById(new NextRequest('http://localhost:3000/api/claims/c1'), {
          params: Promise.resolve({ id: 'c1' }),
        })
      ).status,
    ).toBe(401)
    expect(
      (
        await postClaimAction(new NextRequest('http://localhost:3000/api/claims/c1', { method: 'POST' }), {
          params: Promise.resolve({ id: 'c1' }),
        })
      ).status,
    ).toBe(401)
    expect(
      (
        await postFlag(
          new NextRequest('http://localhost:3000/api/flags', {
            method: 'POST',
            body: JSON.stringify({ targetType: 'item', targetId: 'x', reason: 'spam' }),
          }),
        )
      ).status,
    ).toBe(401)
    expect(
      (
        await postInvestigate(
          new NextRequest('http://localhost:3000/api/matches/demo-match-backpack/investigate', { method: 'POST' }),
          { params: Promise.resolve({ id: 'demo-match-backpack' }) },
        )
      ).status,
    ).toBe(401)
  })

  it('rejects non-admin GET and PATCH /api/admin with 403', async () => {
    expect((await getAdmin(new NextRequest('http://localhost:3000/api/admin'))).status).toBe(403)
    expect(
      (
        await patchAdmin(
          new NextRequest('http://localhost:3000/api/admin', {
            method: 'PATCH',
            body: JSON.stringify({ type: 'moderate_item', itemId: 'x', status: 'flagged' }),
          }),
        )
      ).status,
    ).toBe(403)
  })
})

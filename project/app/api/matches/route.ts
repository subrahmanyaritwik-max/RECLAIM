import { NextRequest, NextResponse } from 'next/server'
import { listMatches } from '@/lib/services/matching-service'

export async function GET(req: NextRequest) {
  const itemId = req.nextUrl.searchParams.get('itemId') ?? undefined
  const result = await listMatches(itemId)
  return NextResponse.json(result)
}

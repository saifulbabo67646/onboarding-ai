import { NextResponse } from 'next/server';
import { perxonaConfig } from '@/lib/server/perxona';

export const dynamic = 'force-dynamic';

/** Public: what the meeting room needs to show the presenter's Perxona avatar. */
export async function GET() {
  return NextResponse.json(await perxonaConfig(), { headers: { 'Cache-Control': 'no-store' } });
}

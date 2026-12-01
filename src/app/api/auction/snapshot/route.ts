import { NextResponse } from 'next/server';
import { connection } from 'next/server';
import { fetchAuctionSnapshot } from '@/lib/auctionData';

export async function GET() {
  await connection();
  const snapshot = await fetchAuctionSnapshot();
  return NextResponse.json(snapshot, {
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

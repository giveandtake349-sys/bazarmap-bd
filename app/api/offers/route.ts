import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Damadam (bargain) feature removed by owner decision, Dec 12, 2026.
// Endpoint kept only to return 410 Gone; no offer data is read or written.
const gone = () =>
  NextResponse.json({ error: "not found" }, { status: 410 });

export async function GET() { return gone(); }
export async function POST() { return gone(); }
export async function PATCH() { return gone(); }
export async function PUT() { return gone(); }
export async function DELETE() { return gone(); }

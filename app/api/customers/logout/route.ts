import { NextResponse } from "next/server";
import { pool, ensureDb, hash } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureDb();
  const token = req.headers.get("x-customer-token") || "";
  if (token) await pool().query("DELETE FROM customer_sessions WHERE token_hash=$1", [hash(token)]);
  return NextResponse.json({ ok: true });
}

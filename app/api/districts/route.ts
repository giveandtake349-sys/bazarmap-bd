import { NextResponse } from "next/server";
import { pool, ensureDb } from "@/lib/db";
import { DIVISIONS, ALL_DISTRICTS } from "@/lib/districts";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDb();
  const { rows } = await pool().query(
    `SELECT district, COUNT(*)::int AS stores,
       COALESCE(SUM((SELECT COUNT(*) FROM products p WHERE p.store_id=s.id)),0)::int AS products
     FROM stores s WHERE hidden=FALSE AND (verification_status='verified' OR is_demo=TRUE) GROUP BY district`);
  const counts: Record<string, { stores: number; products: number }> = {};
  for (const r of rows) counts[r.district] = { stores: r.stores, products: r.products };
  const districts = ALL_DISTRICTS.map((d) => ({
    ...d, stores: counts[d.name]?.stores ?? 0, products: counts[d.name]?.products ?? 0,
  }));
  return NextResponse.json({
    total: districts.length,
    divisions: DIVISIONS.map((d) => ({ name: d.name, en: d.en, districts: d.districts.length })),
    districts,
  });
}

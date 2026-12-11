import { NextResponse } from "next/server";
import { pool, ensureDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDb();
  const { rows } = await pool().query(
    `SELECT d.id, d.name_bn AS name, d.name_en AS en, d.division, d.lat, d.lng,
       COUNT(s.id) FILTER (WHERE s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE))::int AS stores,
       COALESCE(SUM((SELECT COUNT(*) FROM products p WHERE p.store_id=s.id))
         FILTER (WHERE s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)),0)::int AS products
     FROM districts d LEFT JOIN stores s ON s.district_id=d.id
     GROUP BY d.id ORDER BY d.division, d.name_bn`);
  const divisions = [...new Set(rows.map((r: any) => r.division))].map((name) => ({
    name, districts: rows.filter((r: any) => r.division === name).length,
  }));
  return NextResponse.json({ total: rows.length, divisions, districts: rows });
}

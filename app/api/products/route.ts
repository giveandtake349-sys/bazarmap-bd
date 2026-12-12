import { NextResponse } from "next/server";
import { pool, ensureDb, rateLimit, clientIp, CATEGORIES, validImage, canManageStore, planRankSql, effectivePlan, PLANS } from "@/lib/db";

export const dynamic = "force-dynamic";
const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);

export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const cat = url.searchParams.get("category") || "";
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const district = url.searchParams.get("district") || "";
  const districtId = parseInt(url.searchParams.get("district_id") || "") || 0;
  const maxPrice = parseInt(url.searchParams.get("max_price") || "") || 0;
  const sort = url.searchParams.get("sort") || "";
  const orderBy = sort === "price_low" ? "p.price ASC"
    : sort === "price_high" ? "p.price DESC"
    : sort === "rating" ? "s.rating DESC, p.sold_count DESC"
    : sort === "popular" ? `p.sold_count DESC, ${planRankSql()} DESC`
    : `${planRankSql()} DESC, p.created_at DESC`;
  const { rows } = await pool().query(
    `SELECT p.*, s.name AS store_name, s.district AS store_district, s.area AS store_area,
     s.color AS store_color, s.whatsapp AS store_whatsapp, s.delivery_charge AS store_delivery_charge, s.delivery_same AS store_delivery_same, s.delivery_other AS store_delivery_other, s.free_above AS store_free_above, s.advance_required AS store_advance_required,
     s.is_demo AS store_is_demo, s.damadam_enabled AS store_damadam_enabled, s.plan AS store_plan, s.plan_expires_at AS store_plan_expires_at, s.category AS store_category, s.logo_url AS store_logo_url, s.rating AS store_rating, s.verified AS store_verified
     FROM products p JOIN stores s ON s.id=p.store_id
     WHERE s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)
       AND ($1='' OR p.category=$1 OR s.category=$1)
       AND ($2='' OR s.district=$2) AND ($4=0 OR s.district_id=$4) AND ($5=0 OR p.price<=$5)
       AND ($3='' OR lower(p.name) LIKE '%'||$3||'%' OR lower(s.name) LIKE '%'||$3||'%'
            OR lower(s.area) LIKE '%'||$3||'%' OR s.district LIKE '%'||$3||'%' OR lower(p.brand) LIKE '%'||$3||'%' OR lower(p.subcategory) LIKE '%'||$3||'%' OR lower(p.tags) LIKE '%'||$3||'%')
     ORDER BY ${orderBy} LIMIT 200`,
    [CATEGORIES.includes(cat) ? cat : "", district, q, districtId, maxPrice]);
  return NextResponse.json({ products: rows });
}

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  if (b.website) return NextResponse.json({ error: "spam" }, { status: 400 });
  const sid = parseInt(b.store_id);
  const { rows } = await pool().query("SELECT * FROM stores WHERE id=$1", [sid]);
  if (!(await canManageStore(req, rows[0]))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (rows[0].verification_status === "name_mismatch" || rows[0].name_match === false) {
    return NextResponse.json({ error: "দোকানের নাম আর Facebook Page / Trade License-এর নাম এক হতে হবে — নাম ঠিক করে আবার verification জমা দিন, তারপর পণ্য যোগ করতে পারবেন।", code: "name_mismatch" }, { status: 403 });
  }
  if (rows[0].verification_status === "rejected") {
    return NextResponse.json({ error: "Verification rejected — তথ্য ঠিক করে আবার জমা দিন, approve হলে পণ্য যোগ করতে পারবেন।", code: "rejected" }, { status: 403 });
  }
  const plan = effectivePlan(rows[0]);
  const limit = PLANS[plan].productLimit;
  const cnt = (await pool().query("SELECT COUNT(*)::int AS c FROM products WHERE store_id=$1", [sid])).rows[0].c;
  if (!rows[0].is_demo && cnt >= limit) {
    return NextResponse.json({ error: `আপনার ${plan === "free" ? "Free" : plan} plan-এ সর্বোচ্চ ${limit}টি পণ্য রাখা যায়। বেশি পণ্যের জন্য Featured (৳299/মাস) বা Pro (৳499/মাস) plan নিন — dashboard থেকে Upgrade করুন।`, code: "plan_limit" }, { status: 403 });
  }
  if (!(await rateLimit(clientIp(req), "create_product", 30))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা — পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const name = clean(b.name, 100);
  const price = parseInt(b.price);
  if (name.length < 2) return NextResponse.json({ error: "পণ্যের নাম দিন" }, { status: 400 });
  if (!(price > 0 && price < 10000000)) return NextResponse.json({ error: "সঠিক দাম দিন" }, { status: 400 });
  const old = parseInt(b.old_price);
  const image = String(b.image_url ?? "");
  if (!validImage(image)) return NextResponse.json({ error: "ছবি ঠিকমতো দিন (ছোট ছবি upload করুন বা https link)" }, { status: 400 });
  const stock = ["in", "low", "out"].includes(b.stock) ? b.stock : "in";
  const images = Array.isArray(b.images) ? b.images.slice(0, 5).map(String) : (image ? [image] : []);
  for (const im of images) {
    if (!validImage(im)) return NextResponse.json({ error: "ছবি ঠিকমতো দিন" }, { status: 400 });
  }
  const stockQty = Number.isFinite(parseInt(b.stock_qty)) ? Math.max(0, Math.min(100000, parseInt(b.stock_qty))) : -1;
  const ins = await pool().query(
    `INSERT INTO products (store_id,name,price,old_price,category,description,image_url,stock,images,brand,subcategory,sizes,colors,stock_qty,weight,return_days,warranty,tags,sku,damadam_enabled,damadam_min_pct)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING *`,
    [sid, name, price, old > price ? old : null, CATEGORIES.includes(b.category) ? b.category : rows[0].category,
     clean(b.description, 2000), images[0] || image, stockQty === 0 ? "out" : stock,
     JSON.stringify(images), clean(b.brand, 60), clean(b.subcategory, 60),
     clean(b.sizes, 200), clean(b.colors, 200), stockQty, clean(b.weight, 40),
     Math.max(0, Math.min(90, parseInt(b.return_days) || 7)), clean(b.warranty, 120),
     clean(b.tags, 300), clean(b.sku, 60), b.damadam_enabled !== false,
     Math.max(0, Math.min(100, parseInt(b.damadam_min_pct) || 0))]
  );
  return NextResponse.json({ product: ins.rows[0] }, { status: 201 });
}

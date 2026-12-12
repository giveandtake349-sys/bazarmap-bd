import { Pool } from "pg";
import crypto from "crypto";
import { DEMO_STORES } from "./seed";
import { DISTRICT_NAMES, ALL_DISTRICTS } from "./districts";

declare global { var __bmPool: Pool | undefined; var __bmReady: Promise<void> | undefined; }

function connString() {
  const raw = process.env.DATABASE_URL || "";
  return raw.replace(/[?&]channel_binding=[^&]*/g, (m) => (m.startsWith("?") ? "?" : "")).replace(/\?&/, "?").replace(/\?$/, "");
}

export function pool(): Pool {
  if (!global.__bmPool) {
    global.__bmPool = new Pool({
      connectionString: connString(),
      ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return global.__bmPool;
}

export const hash = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export async function ensureDb(): Promise<void> {
  if (!global.__bmReady) {
    global.__bmReady = (async () => {
      const p = pool();
      await p.query(`
        CREATE TABLE IF NOT EXISTS stores (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL, type TEXT NOT NULL, category TEXT NOT NULL,
          district TEXT NOT NULL, area TEXT NOT NULL DEFAULT '',
          whatsapp TEXT NOT NULL DEFAULT '', facebook TEXT NOT NULL DEFAULT '',
          description TEXT NOT NULL DEFAULT '', hours TEXT NOT NULL DEFAULT 'সকাল ৯টা – রাত ১০টা',
          delivery_area TEXT NOT NULL DEFAULT '', delivery_charge INT NOT NULL DEFAULT 60,
          lat DOUBLE PRECISION NOT NULL, lng DOUBLE PRECISION NOT NULL,
          color TEXT NOT NULL DEFAULT '#007AFF',
          verified BOOLEAN NOT NULL DEFAULT FALSE, featured BOOLEAN NOT NULL DEFAULT FALSE,
          hidden BOOLEAN NOT NULL DEFAULT FALSE, is_demo BOOLEAN NOT NULL DEFAULT FALSE,
          rating NUMERIC(2,1) NOT NULL DEFAULT 0,
          owner_hash TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS products (
          id SERIAL PRIMARY KEY,
          store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
          name TEXT NOT NULL, price INT NOT NULL, old_price INT,
          category TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
          image_url TEXT NOT NULL DEFAULT '', stock TEXT NOT NULL DEFAULT 'in',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS reviews (
          id SERIAL PRIMARY KEY,
          store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
          author TEXT NOT NULL, rating INT NOT NULL, text TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS reports (
          id SERIAL PRIMARY KEY,
          store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
          reason TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS rate_events (
          id SERIAL PRIMARY KEY, ip_hash TEXT NOT NULL, action TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        -- additive upgrade: images + counters on stores
        ALTER TABLE customers ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT '';
        ALTER TABLE customers ADD COLUMN IF NOT EXISTS notify_orders BOOLEAN NOT NULL DEFAULT TRUE;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS plan_requested TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS plan_requested_at TIMESTAMPTZ;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS fb_page_name TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS trade_name TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS name_match BOOLEAN NOT NULL DEFAULT TRUE;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS pending_name TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS cover_url TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS views INT NOT NULL DEFAULT 0;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS wa_clicks INT NOT NULL DEFAULT 0;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS call_clicks INT NOT NULL DEFAULT 0;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
        ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
        ALTER TABLE products ADD COLUMN IF NOT EXISTS images TEXT NOT NULL DEFAULT '[]';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS brand TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS subcategory TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS sizes TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS colors TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_qty INT NOT NULL DEFAULT -1;
        ALTER TABLE products ADD COLUMN IF NOT EXISTS weight TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS return_days INT NOT NULL DEFAULT 7;
        ALTER TABLE products ADD COLUMN IF NOT EXISTS warranty TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS tags TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS sku TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN IF NOT EXISTS sold_count INT NOT NULL DEFAULT 0;
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS variant_size TEXT NOT NULL DEFAULT '';
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS variant_color TEXT NOT NULL DEFAULT '';
        ALTER TABLE reviews ADD COLUMN IF NOT EXISTS product_id INT REFERENCES products(id) ON DELETE CASCADE;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS delivery_same INT NOT NULL DEFAULT 60;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS delivery_other INT NOT NULL DEFAULT 120;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS free_above INT NOT NULL DEFAULT 1000;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS advance_required BOOLEAN NOT NULL DEFAULT FALSE;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'pending';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS verify_path TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS verify_name TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS doc_type TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS doc_last4 TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS doc_hash TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS doc_photo TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS fb_followers INT NOT NULL DEFAULT 0;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS bkash TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS agreement BOOLEAN NOT NULL DEFAULT FALSE;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS reject_reason TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS verification_level INT NOT NULL DEFAULT 0;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS doc_verified BOOLEAN NOT NULL DEFAULT FALSE;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS trade_license TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS trade_photo TEXT NOT NULL DEFAULT '';
        UPDATE stores SET verification_level=2, doc_verified=TRUE WHERE is_demo=TRUE;
        UPDATE stores SET verification_status='verified' WHERE is_demo=TRUE AND verification_status<>'verified';
        CREATE TABLE IF NOT EXISTS orders (
          id SERIAL PRIMARY KEY,
          store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
          product_id INT REFERENCES products(id) ON DELETE SET NULL,
          product_name TEXT NOT NULL, unit_price INT NOT NULL,
          qty INT NOT NULL DEFAULT 1, delivery_charge INT NOT NULL DEFAULT 0,
          total INT NOT NULL,
          customer_name TEXT NOT NULL, phone TEXT NOT NULL,
          address TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'new',
          buyer_hash TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_method TEXT NOT NULL DEFAULT 'courier';
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS district TEXT NOT NULL DEFAULT '';
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS advance_required BOOLEAN NOT NULL DEFAULT FALSE;
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_id INT;
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_code TEXT NOT NULL DEFAULT '';
        CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_code ON orders(order_code) WHERE order_code<>'';
        CREATE TABLE IF NOT EXISTS districts (
          id SERIAL PRIMARY KEY, name_bn TEXT NOT NULL UNIQUE, name_en TEXT NOT NULL,
          division TEXT NOT NULL, lat DOUBLE PRECISION NOT NULL, lng DOUBLE PRECISION NOT NULL
        );
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS district_id INT REFERENCES districts(id);
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS district_id INT REFERENCES districts(id);
        CREATE TABLE IF NOT EXISTS customers (
          id SERIAL PRIMARY KEY, phone TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '',
          pin_hash TEXT NOT NULL, district TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS customer_sessions (
          token_hash TEXT PRIMARY KEY, customer_id INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(), expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '90 days'
        );
        CREATE TABLE IF NOT EXISTS customer_addresses (
          id SERIAL PRIMARY KEY, customer_id INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          label TEXT NOT NULL DEFAULT 'বাসা', district TEXT NOT NULL DEFAULT '', address TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS favorites (
          id SERIAL PRIMARY KEY,
          device_hash TEXT NOT NULL, item_type TEXT NOT NULL, item_id INT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE(device_hash, item_type, item_id)
        );
        CREATE TABLE IF NOT EXISTS store_views (
          store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
          viewer_hash TEXT NOT NULL, day DATE NOT NULL DEFAULT CURRENT_DATE,
          PRIMARY KEY (store_id, viewer_hash, day)
        );
        CREATE INDEX IF NOT EXISTS idx_orders_store ON orders(store_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_hash, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_favorites_device ON favorites(device_hash);
        CREATE INDEX IF NOT EXISTS idx_stores_district ON stores(district);
        CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id);
        CREATE INDEX IF NOT EXISTS idx_reviews_store ON reviews(store_id);
        CREATE INDEX IF NOT EXISTS idx_rate ON rate_events(ip_hash, action, created_at);
        ALTER TABLE customers ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'customer';
        ALTER TABLE customers ADD COLUMN IF NOT EXISTS district_id INT REFERENCES districts(id);
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS seller_id INT REFERENCES customers(id) ON DELETE SET NULL;
        ALTER TABLE favorites ADD COLUMN IF NOT EXISTS customer_id INT REFERENCES customers(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_stores_seller ON stores(seller_id);
        CREATE INDEX IF NOT EXISTS idx_favorites_customer ON favorites(customer_id);
        -- 2035 live layer: real opening hours, LIVE flag, announcement, follows
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS open_time TEXT NOT NULL DEFAULT '09:00';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS close_time TEXT NOT NULL DEFAULT '22:00';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS open_days TEXT NOT NULL DEFAULT '0,1,2,3,4,5,6';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS announcement TEXT NOT NULL DEFAULT '';
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS live_until TIMESTAMPTZ;
        CREATE TABLE IF NOT EXISTS shop_follows (
          id SERIAL PRIMARY KEY,
          device_hash TEXT NOT NULL, customer_id INT REFERENCES customers(id) ON DELETE CASCADE,
          store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE(device_hash, store_id)
        );
        CREATE INDEX IF NOT EXISTS idx_follows_customer ON shop_follows(customer_id);
        CREATE INDEX IF NOT EXISTS idx_follows_store ON shop_follows(store_id);
        -- Differentiators: price comparison + damadam (bargain offers)
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS damadam_enabled BOOLEAN NOT NULL DEFAULT TRUE;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS damadam_min_pct INT NOT NULL DEFAULT 70;
        ALTER TABLE stores ADD COLUMN IF NOT EXISTS damadam_auto_accept_pct INT NOT NULL DEFAULT 0;
        ALTER TABLE products ADD COLUMN IF NOT EXISTS damadam_enabled BOOLEAN NOT NULL DEFAULT TRUE;
        ALTER TABLE products ADD COLUMN IF NOT EXISTS damadam_min_pct INT NOT NULL DEFAULT 0;
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS offer_id INT;
        CREATE TABLE IF NOT EXISTS offers (
          id SERIAL PRIMARY KEY,
          product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
          customer_id INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          list_price INT NOT NULL, offer_price INT NOT NULL, current_price INT NOT NULL,
          last_by TEXT NOT NULL DEFAULT 'customer',
          status TEXT NOT NULL DEFAULT 'pending',
          rounds INT NOT NULL DEFAULT 1,
          message TEXT NOT NULL DEFAULT '', seller_message TEXT NOT NULL DEFAULT '',
          variant_size TEXT NOT NULL DEFAULT '', variant_color TEXT NOT NULL DEFAULT '',
          qty INT NOT NULL DEFAULT 1, order_id INT,
          expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '24 hours',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS idx_offers_customer ON offers(customer_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_offers_store ON offers(store_id, created_at DESC);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_offers_active
          ON offers(customer_id, product_id) WHERE status IN ('pending','countered');
      `);
      for (const d of ALL_DISTRICTS) {
        await p.query(
          `INSERT INTO districts (name_bn,name_en,division,lat,lng) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (name_bn) DO UPDATE SET name_en=EXCLUDED.name_en, division=EXCLUDED.division,
             lat=EXCLUDED.lat, lng=EXCLUDED.lng`,
          [d.name, d.en, d.division, d.lat, d.lng]);
      }
      await p.query(`UPDATE stores s SET district_id=d.id FROM districts d
                     WHERE s.district_id IS NULL AND d.name_bn=s.district`);
      await p.query(`UPDATE orders o SET district_id=d.id FROM districts d
                     WHERE o.district_id IS NULL AND d.name_bn=o.district`);
      await p.query(`UPDATE customers c SET district_id=d.id FROM districts d
                     WHERE c.district_id IS NULL AND d.name_bn=c.district`);
      const demoHours: Record<string, [string, string]> = {
        "মিরপুর ফ্যাশন হাউস (ডেমো)": ["10:00", "22:00"],
        "ধানমন্ডি গ্যাজেট জোন (ডেমো)": ["10:00", "21:00"],
        "চট্টগ্রাম সি-ফুড বাজার (ডেমো)": ["07:00", "21:00"],
        "সিলেট টি বাজার (ডেমো)": ["09:00", "22:00"],
        "রাজশাহী ম্যাংগো পয়েন্ট (ডেমো)": ["08:00", "22:00"],
        "খুলনা ফ্রেশ ফিশ (ডেমো)": ["06:00", "14:00"],
        "রংপুর হোম ডেকর (ডেমো)": ["09:00", "21:00"],
        "বরিশাল বিউটি কর্নার (ডেমো)": ["10:00", "21:00"],
        "কুমিল্লা খাদি হাউস (ডেমো)": ["09:00", "21:00"],
        "উত্তরা হোম সার্ভিস (ডেমো)": ["08:00", "22:00"],
      };
      for (const [name, [o, c]] of Object.entries(demoHours)) {
        await p.query("UPDATE stores SET open_time=$1, close_time=$2 WHERE is_demo=TRUE AND name=$3", [o, c, name]);
      }
      // Demo comparison set (labelled demo stores): same/similar products in
      // other demo shops so 'kacher dokane dam tulona' works out of the box.
      const demoCompare: [string, string, number, number | null, string, string][] = [
        ["কুমিল্লা খাদি হাউস (ডেমো)", "প্রিমিয়াম পাঞ্জাবি", 1350, 1650, "Fashion", "panjabi, premium, cotton"],
        ["মিরপুর ফ্যাশন হাউস (ডেমো)", "খাদি পাঞ্জাবি", 1250, null, "Fashion", "panjabi, khadi"],
        ["রাজশাহী ম্যাংগো পয়েন্ট (ডেমো)", "খাঁটি মধু ১ কেজি", 780, 900, "Grocery", "honey, modhu"],
        ["ধানমন্ডি গ্যাজেট জোন (ডেমো)", "ভিটামিন সি সিরাম", 920, null, "Beauty", "serum, skincare"],
        ["চট্টগ্রাম সি-ফুড বাজার (ডেমো)", "রুই মাছ ১ কেজি", 480, null, "Food", "rui, mach, fish"],
        ["সিলেট টি বাজার (ডেমো)", "হিমসাগর আম ৫ কেজি", 980, null, "Food", "aam, mango, himsagor"],
      ];
      for (const [storeName, prodName, price, old, cat, tags] of demoCompare) {
        await p.query(
          `INSERT INTO products (store_id,name,price,old_price,category,description,stock,tags,damadam_enabled)
           SELECT s.id,$2,$3,$4,$5,'ডেমো পণ্য — দাম তুলনা দেখার জন্য','in',$6,TRUE FROM stores s
           WHERE s.is_demo=TRUE AND s.name=$1
             AND NOT EXISTS (SELECT 1 FROM products p WHERE p.store_id=s.id AND p.name=$2)`,
          [storeName, prodName, price, old, cat, tags]);
      }
      await p.query(`UPDATE products SET damadam_enabled=TRUE WHERE store_id IN (SELECT id FROM stores WHERE is_demo=TRUE)`);
      await p.query(`UPDATE stores SET damadam_enabled=TRUE, damadam_min_pct=70 WHERE is_demo=TRUE`);
      const { rows } = await p.query("SELECT COUNT(*)::int AS c FROM stores");
      if (rows[0].c === 0) await seed(p);
    })().catch((e) => { global.__bmReady = undefined; throw e; });
  }
  return global.__bmReady;
}

async function seed(p: Pool) {
  for (const s of DEMO_STORES) {
    const { rows } = await p.query(
      `INSERT INTO stores (name,type,category,district,area,whatsapp,facebook,description,hours,delivery_area,delivery_charge,lat,lng,color,verified,featured,is_demo,rating,owner_hash,verification_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,TRUE,$17,'demo','verified') RETURNING id`,
      [s.name, s.type, s.category, s.district, s.area, s.whatsapp, s.facebook, s.description, s.hours, s.delivery_area, s.delivery_charge, s.lat, s.lng, s.color, s.verified, s.featured, s.rating]
    );
    const id = rows[0].id;
    for (const pr of s.products) {
      await p.query(
        "INSERT INTO products (store_id,name,price,old_price,category,description,stock) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        [id, pr.name, pr.price, pr.old_price ?? null, s.category, pr.description ?? "", pr.stock ?? "in"]
      );
    }
    for (const r of s.reviews) {
      await p.query("INSERT INTO reviews (store_id,author,rating,text) VALUES ($1,$2,$3,$4)", [id, r.author, r.rating, r.text]);
    }
  }
}

export async function rateLimit(ip: string, action: string, limit: number, windowMin = 60): Promise<boolean> {
  const p = pool();
  const h = hash(ip + ":" + action);
  const { rows } = await p.query(
    "SELECT COUNT(*)::int AS c FROM rate_events WHERE ip_hash=$1 AND action=$2 AND created_at > now() - ($3 || ' minutes')::interval",
    [h, action, String(windowMin)]
  );
  if (rows[0].c >= limit) return false;
  await p.query("INSERT INTO rate_events (ip_hash, action) VALUES ($1,$2)", [h, action]);
  return true;
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
}

export const CATEGORIES = ["Fashion", "Electronics", "Food", "Home", "Beauty", "Grocery", "Services"];
export const TYPES = ["real", "facebook", "virtual"];
export const DISTRICTS = DISTRICT_NAMES;
export const ORDER_STATUSES = ["new", "confirmed", "courier_booked", "shipped", "delivered", "cancelled", "returned"];
export const DELIVERY_METHODS = ["courier", "own", "pickup"];
export function deliveryCharge(store: any, method: string, district: string, subtotal: number): number {
  if (method === "pickup") return 0;
  if (store.free_above > 0 && subtotal >= store.free_above) return 0;
  return district === store.district ? (store.delivery_same ?? 60) : (store.delivery_other ?? 120);
}
// Accept an https image URL or a small compressed data-URL (client compresses).
export function validImage(v: string): boolean {
  if (!v) return true;
  if (/^https:\/\//.test(v)) return v.length <= 600;
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= 420000;
}

export type VerifyInput = {
  verify_path?: string; verify_name?: string; doc_type?: string; doc_number?: string;
  doc_photo?: string; fb_followers?: any; facebook?: string; bkash?: string; agreement?: any;
  trade_license?: string; trade_photo?: string;
  name?: string; fb_page_name?: string; trade_name?: string;
};
// Shop-name rule: store name must match the Facebook Page name (or trade
// license name) — the shop must really exist under that name.
const NAME_SUFFIXES = new Set(["shop","store","house","enterprise","enterprises","traders","trading",
  "bd","bangladesh","online","mart","point","center","centre","দোকান","স্টোর","হাউস",
  "এন্টারপ্রাইজ","ট্রেডার্স","বিডি","বাংলাদেশ","অনলাইন","মার্ট","পয়েন্ট","সেন্টার"]);
export function normalizeShopName(v: any): string {
  const tokens = String(v ?? "").toLowerCase()
    .replace(/\(\s*(ডেমো|demo)\s*\)/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean)
    .filter((t) => !NAME_SUFFIXES.has(t));
  return tokens.join("");
}
export function shopNamesMatch(storeName: any, proofName: any): boolean {
  const a = normalizeShopName(storeName), b = normalizeShopName(proofName);
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.includes(short);
}
// Two-level verification:
//  Level 1 (store goes live): WhatsApp + (Facebook Page 500+ followers OR trade license)
//  Level 2 Verified Pro (optional): additionally NID/Passport verified.
export function validateVerification(b: VerifyInput, facebookLink: string):
  { error: string } | { path: string; name: string; docType: string; last4: string; docHash: string; photo: string; followers: number; bkash: string; tradeLicense: string; tradePhoto: string; hasDoc: boolean; fbPageName: string; tradeName: string; nameMatch: boolean } {
  const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);
  if (!b.agreement) return { error: "শর্তে সম্মতি দিতে হবে (আসল পণ্য, COD/ডেলিভারির দায়িত্ব, প্রতারণা নয়)" };
  const bk = normBdPhone(b.bkash);
  if (!bk) return { error: "সঠিক bKash/Nagad নম্বর দিন (01XXXXXXXXX)" };
  const path = b.verify_path === "trade" ? "trade" : b.verify_path === "facebook" ? "facebook" : "";
  if (!path) return { error: "Level 1 verification বেছে নিন: Facebook Page (৫০০+ followers) অথবা Trade License" };
  let followers = 0; let tradeLicense = ""; let tradePhoto = "";
  const fbPageName = clean(b.fb_page_name, 100);
  const tradeName = clean(b.trade_name, 100);
  if (path === "facebook") {
    followers = parseInt(toAsciiDigits(b.fb_followers)) || 0;
    if (!/^https:\/\/(www\.)?(facebook\.com|fb\.com)\//.test(facebookLink)) {
      return { error: "Facebook Page-এর link দিন" };
    }
    if (followers < 500) return { error: "Facebook Page-এ কমপক্ষে ৫০০ followers থাকতে হবে" };
    if (fbPageName.length < 2) return { error: "Facebook Page-এর আসল নামটি লিখুন (Page-এ যেভাবে দেখায়)" };
  } else {
    tradeLicense = clean(b.trade_license, 60);
    tradePhoto = String(b.trade_photo ?? "");
    if (tradeLicense.length < 4 && !tradePhoto) return { error: "Trade License নম্বর অথবা ছবি দিন" };
    if (!validImage(tradePhoto)) return { error: "Trade License-এর ছবি ঠিকমতো দিন" };
    if (tradeName.length < 2) return { error: "Trade License-এ থাকা দোকানের নামটি লিখুন" };
  }
  // Optional Level 2 document
  const docRaw = clean(b.doc_number, 30).replace(/[\s-]/g, "").toUpperCase();
  const name = clean(b.verify_name, 80);
  let docType = ""; let last4 = ""; let docHash = ""; let photo = "";
  if (docRaw) {
    docType = b.doc_type === "passport" ? "passport" : b.doc_type === "nid" ? "nid" : "";
    if (name.length < 3) return { error: "ডকুমেন্ট অনুযায়ী পুরো নাম দিন" };
    if (!docType) return { error: "ডকুমেন্টের ধরন বেছে নিন (NID / Passport)" };
    if (docType === "nid" && !/^\d{10}$|^\d{13}$|^\d{17}$/.test(docRaw)) {
      return { error: "সঠিক NID নম্বর দিন (১০/১৩/১৭ সংখ্যা)" };
    }
    if (docType === "passport" && !/^[A-Z0-9]{8,9}$/.test(docRaw)) {
      return { error: "সঠিক Passport নম্বর দিন" };
    }
    photo = String(b.doc_photo ?? "");
    if (!validImage(photo)) return { error: "ডকুমেন্টের ছবি ঠিকমতো দিন" };
    const key = process.env.ADMIN_KEY || "bazarmap";
    docHash = crypto.createHmac("sha256", key).update(docRaw).digest("hex");
    last4 = docRaw.slice(-4);
  }
  const proofName = path === "facebook" ? fbPageName : tradeName;
  const nameMatch = b.name ? shopNamesMatch(b.name, proofName) : true;
  return { path, name, docType, last4, docHash, photo, followers, bkash: bk,
           tradeLicense, tradePhoto, hasDoc: !!docRaw, fbPageName, tradeName, nameMatch };
}

export async function customerFromToken(req: Request) {
  const token = req.headers.get("x-customer-token") || "";
  if (!token) return null;
  const { rows } = await pool().query(
    `SELECT c.id,c.phone,c.name,c.district,c.district_id,c.address,c.role,c.photo_url,c.notify_orders FROM customer_sessions s
     JOIN customers c ON c.id=s.customer_id
     WHERE s.token_hash=$1 AND s.expires_at>now()`, [hash(token)]);
  return rows[0] || null;
}
// Accept Bangla digits (০-৯), +880 / 880 / 01 / 1XXXXXXXXX, spaces and dashes.
export const toAsciiDigits = (v: any) =>
  String(v ?? "").replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c)));
export const normBdPhone = (v: any) => {
  let d = toAsciiDigits(v).replace(/[^\d]/g, "");
  if (/^1[3-9]\d{8}$/.test(d)) d = "0" + d;
  if (/^8801[3-9]\d{8}$/.test(d)) return d;
  if (/^01[3-9]\d{8}$/.test(d)) return "88" + d;
  return "";
};

export async function resolveDistrict(idRaw: any, nameRaw: any) {
  const p = pool();
  const id = parseInt(idRaw);
  // id 0 / empty = "not picked yet" (UI default district) -> fall back to name.
  // ROOT-CAUSE FIX: previously id=0 returned null and EVERY default-district
  // signup / store creation failed with "সঠিক জেলা বেছে নিন".
  if (id > 0) {
    const { rows } = await p.query("SELECT * FROM districts WHERE id=$1", [id]);
    if (rows[0]) return rows[0];
  }
  const name = String(nameRaw ?? "").trim();
  if (!name) return null;
  const { rows } = await p.query(
    "SELECT * FROM districts WHERE name_bn=$1 OR lower(name_en)=lower($1)", [name]);
  return rows[0] || null;
}

export const pinHash = (phone: string, pin: string) =>
  crypto.createHmac("sha256", process.env.ADMIN_KEY || "bazarmap").update(phone + ":" + pin).digest("hex");

export async function createSession(customerId: number): Promise<string> {
  const token = crypto.randomUUID() + "-" + crypto.randomUUID();
  await pool().query("INSERT INTO customer_sessions (token_hash,customer_id) VALUES ($1,$2)", [hash(token), customerId]);
  return token;
}

// Tie device-token data (stores created before seller accounts, favorites) to the account.
export async function claimDeviceData(customerId: number, ownerToken: string) {
  if (!ownerToken || ownerToken.length < 16) return;
  const p = pool();
  await p.query("UPDATE stores SET seller_id=$1 WHERE owner_hash=$2 AND seller_id IS NULL",
    [customerId, hash(ownerToken)]);
  await p.query("UPDATE favorites SET customer_id=$1 WHERE device_hash=$2 AND customer_id IS NULL",
    [customerId, hash(ownerToken)]);
  await p.query("UPDATE shop_follows SET customer_id=$1 WHERE device_hash=$2 AND customer_id IS NULL",
    [customerId, hash(ownerToken)]);
}

// A store is manageable by its seller account (any device) or legacy device token.
export async function canManageStore(req: Request, store: any): Promise<boolean> {
  if (!store) return false;
  const owner = req.headers.get("x-owner-token") || "";
  if (owner && store.owner_hash && store.owner_hash === hash(owner)) return true;
  if (store.seller_id) {
    const c = await customerFromToken(req);
    if (c && c.id === store.seller_id) return true;
  }
  return false;
}

// ---- 2035 live layer helpers (server-side, Asia/Dhaka) ----
export function dhakaNow(): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((x) => x.type === t)?.value || "";
  const days: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { day: days[get("weekday")] ?? 0, minutes: (parseInt(get("hour")) % 24) * 60 + parseInt(get("minute")) };
}
const toMin = (t: any, dflt: number) => {
  const m = String(t ?? "").match(/^(\d{1,2}):(\d{2})$/);
  return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : dflt;
};
export function storeOpenNow(r: any): boolean {
  const { day, minutes } = dhakaNow();
  const days = String(r.open_days ?? "0,1,2,3,4,5,6").split(",").map((x: string) => parseInt(x));
  const open = toMin(r.open_time, 540), close = toMin(r.close_time, 1320);
  if (close > open) return days.includes(day) && minutes >= open && minutes < close;
  // overnight shop (e.g. 18:00-02:00)
  return (days.includes(day) && minutes >= open) || (days.includes((day + 6) % 7) && minutes < close);
}
export const storeIsLive = (r: any) => !!r.live_until && new Date(r.live_until).getTime() > Date.now();
export function liveFields(r: any) {
  return {
    open_time: r.open_time ?? "09:00", close_time: r.close_time ?? "22:00",
    open_days: r.open_days ?? "0,1,2,3,4,5,6", announcement: r.announcement ?? "",
    live_until: r.live_until ?? null, open_now: storeOpenNow(r), is_live: storeIsLive(r),
    follower_count: r.follower_count ?? 0,
  };
}
export const validTime = (v: any) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v ?? ""));
export const cleanOpenDays = (v: any) => {
  const days = [...new Set(String(v ?? "").split(",").map((x) => parseInt(x)).filter((d) => d >= 0 && d <= 6))];
  return days.length ? days.sort().join(",") : "0,1,2,3,4,5,6";
};

// Subscription plans (income model: subscription only, no commission)
export const PLANS = {
  free: { price: 0, productLimit: 30 },
  featured: { price: 299, productLimit: 100 },
  pro: { price: 499, productLimit: 100000 },
} as const;
export type PlanKey = keyof typeof PLANS;
export function effectivePlan(r: any): PlanKey {
  if (r?.is_demo) return r.featured ? "featured" : "free";
  const p = r?.plan;
  if ((p === "featured" || p === "pro") && r.plan_expires_at &&
      new Date(r.plan_expires_at).getTime() > Date.now()) return p;
  return "free";
}
export const planRankSql = (alias = "s") =>
  `CASE WHEN ${alias}.plan='pro' AND ${alias}.plan_expires_at>now() THEN 2
        WHEN ${alias}.plan='featured' AND ${alias}.plan_expires_at>now() THEN 1
        WHEN ${alias}.is_demo AND ${alias}.featured THEN 1 ELSE 0 END`;

// ---- Price comparison: honest similar-product matching ----
const SIM_STOP = new Set(["premium","প্রিমিয়াম","original","অরিজিনাল","new","নতুন","best","সেরা",
  "kg","কেজি","gram","গ্রাম","gm","pcs","টি","টা","set","সেট","pack","প্যাক"]);
export function productTokens(name: any, tags: any = ""): string[] {
  const raw = `${name ?? ""} ${String(tags ?? "").replace(/,/g, " ")}`
    .replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c))).toLowerCase();
  return [...new Set(raw.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").split(/\s+/)
    .filter((t) => t.length >= 2 && !SIM_STOP.has(t)))];
}
export function similarityScore(a: any, b: any): number {
  const ta = productTokens(a.name, a.tags), tb = productTokens(b.name, b.tags);
  if (!ta.length || !tb.length) return 0;
  const shared = ta.filter((t) => tb.includes(t));
  const meaningful = shared.filter((t) => !/^\d+$/.test(t));
  if (!meaningful.length) return 0;
  return shared.length / Math.min(ta.length, tb.length);
}
export const damadamMinPct = (product: any, store: any) =>
  Math.max(50, Math.min(100, product?.damadam_min_pct > 0 ? product.damadam_min_pct : (store?.damadam_min_pct ?? 70)));

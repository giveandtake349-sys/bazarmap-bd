import { Pool } from "pg";
import crypto from "crypto";
import { DEMO_STORES } from "./seed";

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
        CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id);
        CREATE INDEX IF NOT EXISTS idx_reviews_store ON reviews(store_id);
        CREATE INDEX IF NOT EXISTS idx_rate ON rate_events(ip_hash, action, created_at);
      `);
      const { rows } = await p.query("SELECT COUNT(*)::int AS c FROM stores");
      if (rows[0].c === 0) await seed(p);
    })().catch((e) => { global.__bmReady = undefined; throw e; });
  }
  return global.__bmReady;
}

async function seed(p: Pool) {
  for (const s of DEMO_STORES) {
    const { rows } = await p.query(
      `INSERT INTO stores (name,type,category,district,area,whatsapp,facebook,description,hours,delivery_area,delivery_charge,lat,lng,color,verified,featured,is_demo,rating,owner_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,TRUE,$17,'demo') RETURNING id`,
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
export const DISTRICTS = ["ঢাকা", "চট্টগ্রাম", "খুলনা", "রাজশাহী", "সিলেট", "বরিশাল", "রংপুর", "কুমিল্লা", "নারায়ণগঞ্জ", "গাজীপুর", "ময়মনসিংহ", "কক্সবাজার", "অন্যান্য"];

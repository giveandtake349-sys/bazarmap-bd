import { DISTRICT_NAMES } from "./districts";
export { DIVISIONS, ALL_DISTRICTS, districtInfo, nearbyDistricts } from "./districts";

export type Store = {
  id: number; name: string; type: string; category: string; district: string; area: string;
  whatsapp: string; facebook: string; description: string; hours: string;
  delivery_area: string; delivery_charge: number; lat: number; lng: number; color: string;
  verified: boolean; featured: boolean; hidden?: boolean; is_demo: boolean; rating: number;
  product_count: number; review_count: number; product_names: string;
  logo_url?: string; cover_url?: string; views?: number; wa_clicks?: number; call_clicks?: number;
  order_count?: number;
  delivery_same?: number; delivery_other?: number; free_above?: number; advance_required?: boolean;
  verification_status?: string; verify_path?: string; reject_reason?: string;
  fb_page_name?: string; trade_name?: string; name_match?: boolean; pending_name?: string;
  verification_level?: number; doc_verified?: boolean; district_id?: number | null;
  open_time?: string; close_time?: string; open_days?: string; announcement?: string;
  live_until?: string | null; open_now?: boolean; is_live?: boolean; follower_count?: number;
  sold_count?: number;
  plan?: string; plan_expires_at?: string | null; plan_requested?: string;
  damadam_enabled?: boolean; damadam_min_pct?: number; damadam_auto_accept_pct?: number;
};
export type Product = {
  id: number; store_id: number; name: string; price: number; old_price: number | null;
  category: string; description: string; image_url: string; stock: string;
  store_name?: string; store_district?: string; store_area?: string; store_color?: string;
  store_whatsapp?: string; store_delivery_charge?: number; store_is_demo?: boolean;
  store_delivery_same?: number; store_delivery_other?: number; store_free_above?: number; store_advance_required?: boolean;
  images?: string; brand?: string; subcategory?: string; sizes?: string; colors?: string;
  stock_qty?: number; weight?: string; return_days?: number; warranty?: string; tags?: string;
  sku?: string; sold_count?: number; favorite_count?: number; product_rating?: number;
  product_review_count?: number; store_rating?: number; store_verified?: boolean;
  store_logo_url?: string; created_at?: string;
  damadam_enabled?: boolean; damadam_min_pct?: number; store_damadam_enabled?: boolean;
  is_self?: boolean; delivery_to_you?: number; total_to_you?: number;
};
export type Review = { id: number; author: string; rating: number; text: string; created_at: string };
export type Order = {
  id: number; store_id: number; product_id: number | null; product_name: string;
  unit_price: number; qty: number; delivery_charge: number; total: number;
  customer_name: string; phone: string; address: string; note: string;
  status: string; created_at: string; store_name?: string; store_whatsapp?: string;
  delivery_method?: string; district?: string; advance_required?: boolean; order_code?: string;
  variant_size?: string; variant_color?: string; offer_id?: number | null;
};
export type Offer = {
  id: number; product_id: number; store_id: number; customer_id: number;
  list_price: number; offer_price: number; current_price: number; last_by: string;
  status: string; rounds: number; message: string; seller_message: string;
  variant_size: string; variant_color: string; qty: number; order_id: number | null;
  expires_at: string; created_at: string; product_name: string; product_price: number;
  product_image?: string; store_name: string; store_district: string; store_area: string;
  store_logo_url?: string; store_color?: string; customer_name: string; customer_phone: string;
  store_delivery_same?: number; store_delivery_other?: number; store_free_above?: number;
};
export const OFFER_STATUS_BN: Record<string, string> = {
  pending: '⏳ দোকানের উত্তরের অপেক্ষায়', countered: '💬 দোকান পাল্টা দাম দিয়েছে',
  accepted: '🎉 দাম মেনে নেওয়া হয়েছে', rejected: '❌ মেনে নেওয়া হয়নি',
  expired: '⌛ মেয়াদ শেষ', ordered: '✔ অর্ডার হয়ে গেছে',
};

export const bn = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
export const taka = (n: number) => "৳" + bn(n.toLocaleString("en-IN"));
export const TYPE_BN: Record<string, string> = { real: "আসল দোকান", facebook: "ফেসবুক দোকান", virtual: "ভার্চুয়াল দোকান" };
export const CAT_BN: Record<string, string> = { Fashion: "ফ্যাশন", Electronics: "ইলেকট্রনিক্স", Food: "খাবার", Home: "হোম ডেকর", Beauty: "বিউটি", Grocery: "মুদি বাজার", Services: "সার্ভিস" };
export const CAT_EMOJI: Record<string, string> = { Fashion: "👕", Electronics: "🎧", Food: "🐟", Home: "🏠", Beauty: "💄", Grocery: "🛒", Services: "🔧" };
export const CATEGORIES = Object.keys(CAT_BN);
export const DISTRICTS = DISTRICT_NAMES;
export const ORDER_STATUS_BN: Record<string, string> = {
  new: "নতুন", confirmed: "নিশ্চিত", courier_booked: "কুরিয়ার বুক হয়েছে",
  shipped: "পাঠানো হয়েছে", delivered: "ডেলিভারি হয়েছে", cancelled: "বাতিল", returned: "ফেরত এসেছে",
};
export const DELIVERY_METHOD_BN: Record<string, string> = {
  courier: "🚚 কুরিয়ার ডেলিভারি", own: "🛵 দোকানের নিজস্ব ডেলিভারি", pickup: "🏪 দোকান থেকে নিবো",
};
export function calcDelivery(
  store: { district?: string; delivery_same?: number; delivery_other?: number; free_above?: number },
  method: string, district: string, subtotal: number
): number {
  if (method === "pickup") return 0;
  const freeAbove = store.free_above ?? 1000;
  if (freeAbove > 0 && subtotal >= freeAbove) return 0;
  return district === store.district ? (store.delivery_same ?? 60) : (store.delivery_other ?? 120);
}

export function ownerToken(): string {
  let t = localStorage.getItem("bm_owner") || "";
  if (!t) {
    t = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)) + "-" + Date.now().toString(36);
    localStorage.setItem("bm_owner", t);
  }
  return t;
}

export const waLink = (s: Store, product?: string) =>
  `https://wa.me/${s.whatsapp}?text=${encodeURIComponent(
    product
      ? `আসসালামু আলাইকুম, BazarMap BD থেকে আপনার দোকান "${s.name}"-এর "${product}" পণ্যটি সম্পর্কে জানতে চাই।`
      : `আসসালামু আলাইকুম, BazarMap BD থেকে আপনার দোকান "${s.name}" সম্পর্কে জানতে চাই।`
  )}`;

export function track(storeId: number, kind: "view" | "whatsapp" | "call") {
  try {
    fetch(`/api/stores/${storeId}/track`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-owner-token": ownerToken() },
      body: JSON.stringify({ kind }), keepalive: true,
    }).catch(() => {});
  } catch { /* ignore */ }
}

// Open-now from the store's real hours (server computes Asia/Dhaka; client fallback same math).
export function isOpenNow(store?: { open_time?: string; close_time?: string; open_days?: string; open_now?: boolean } | null): boolean {
  if (store && typeof store.open_now === "boolean") return store.open_now;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((x) => x.type === t)?.value || "";
  const days: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const day = days[get("weekday")] ?? 0;
  const minutes = (parseInt(get("hour")) % 24) * 60 + parseInt(get("minute"));
  const toMin = (t: any, d: number) => { const m = String(t ?? "").match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : d; };
  const open = toMin(store?.open_time, 540), close = toMin(store?.close_time, 1320);
  const openDays = String(store?.open_days ?? "0,1,2,3,4,5,6").split(",").map((x) => parseInt(x));
  if (close > open) return openDays.includes(day) && minutes >= open && minutes < close;
  return (openDays.includes(day) && minutes >= open) || (openDays.includes((day + 6) % 7) && minutes < close);
}
export const isLiveNow = (s?: { is_live?: boolean; live_until?: string | null } | null) =>
  !!s && (typeof s.is_live === "boolean" ? s.is_live : !!s.live_until && new Date(s.live_until).getTime() > Date.now());
export const fmtTime12 = (t?: string) => {
  const m = String(t ?? "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return t || "";
  let h = +m[1]; const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12;
  return `${bn(h)}:${bn(m[2])} ${ap}`;
};
export const DAY_BN = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];

// ---- Intent search: natural Bangla/Banglish -> filters ----
export type Intent = {
  district?: string; area?: string; category?: string; maxPrice?: number;
  sort?: "price_low" | "rating" | "popular"; text: string;
  chips: { key: string; label: string }[];
};
const CAT_KEYWORDS: [string, string[]][] = [
  ["Fashion", ["পাঞ্জাবি", "panjabi", "শাড়ি", "saree", "shari", "টি-শার্ট", "t-shirt", "জিন্স", "jeans", "শার্ট", "shirt", "খাদি", "ফ্যাশন", "fashion", "জামা", "প্যান্ট"]],
  ["Electronics", ["মোবাইল", "mobile", "phone", "ফোন", "ইয়ারবাড", "earbud", "গ্যাজেট", "gadget", "চার্জার", "charger", "স্মার্ট ওয়াচ", "smart watch", "ইলেকট্রনিক্স", "electronics", "হেডফোন"]],
  ["Food", ["মাছ", "mach", "fish", "ইলিশ", "চিংড়ি", "আম", "mango", "খাবার", "food", "রুপচাঁদা", "রুই"]],
  ["Grocery", ["চা", "tea", "মধু", "honey", "মুদি", "grocery", "চাল", "ডাল"]],
  ["Beauty", ["সিরাম", "serum", "বিউটি", "beauty", "মেকআপ", "makeup", "লিপস্টিক", "সানস্ক্রিন", "স্কিনকেয়ার"]],
  ["Home", ["ল্যাম্প", "lamp", "ঘড়ি", "clock", "হোম", "home", "ডেকর", "decor", "ফার্নিচার"]],
  ["Services", ["সার্ভিস", "service", "ac ", "এসি", "ইলেকট্রিশিয়ান", "প্লাম্বিং"]],
];
export function parseIntent(raw: string, districtRows: any[], areas: string[]): Intent {
  const q0 = String(raw || "").trim();
  const q = q0.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).toLowerCase();
  const intent: Intent = { text: "", chips: [] };
  if (!q) return intent;
  let rest = " " + q + " ";
  // max price: "1500 takar moddhe", "১৫০০ টাকার মধ্যে", "under 1500", "৳1500"
  const priceM = rest.match(/(?:under|below|max|সর্বোচ্চ|এর মধ্যে|er moddhe)\s*(?:৳|tk\.?|taka)?\s*(\d{3,7})/)
    || rest.match(/(?:৳|tk\.?\s*)?(\d{3,7})\s*(?:টাকার মধ্যে|টাকার ভিতরে|টাকার নিচে|takar moddhe|takar vitore|takar niche|টাকা|taka|tk\b)/)
    || rest.match(/৳\s*(\d{3,7})/);
  if (priceM) {
    intent.maxPrice = parseInt(priceM[1]);
    intent.chips.push({ key: "price", label: `💰 ≤${taka(intent.maxPrice)}` });
    rest = rest.replace(priceM[0], " ");
  }
  // district (Bangla or English name)
  for (const d of districtRows) {
    const bnName = String(d.name || "").toLowerCase(), enName = String(d.en || "").toLowerCase();
    if ((bnName && rest.includes(bnName)) || (enName && rest.includes(enName))) {
      intent.district = d.name;
      intent.chips.push({ key: "district", label: `📍 ${d.name}` });
      rest = rest.replace(bnName, " ").replace(enName, " ");
      break;
    }
  }
  // area (first word of a real store area, e.g. মিরপুর)
  if (!intent.district) {
    const bases = [...new Set(areas.map((a) => String(a || "").split(/[\s,]+/)[0]).filter((a) => a.length >= 3))];
    for (const base of bases) {
      if (rest.includes(base.toLowerCase())) {
        intent.area = base;
        intent.chips.push({ key: "area", label: `📍 ${base}` });
        rest = rest.replace(base.toLowerCase(), " ");
        break;
      }
    }
  }
  // category keyword
  for (const [cat, words] of CAT_KEYWORDS) {
    const hit = words.find((w) => rest.includes(w));
    if (hit) {
      intent.category = cat;
      intent.chips.push({ key: "category", label: `${CAT_EMOJI[cat]} ${CAT_BN[cat]}` });
      rest = rest.replace(hit, " ");
      break;
    }
  }
  // sort intent
  if (/(সস্তা|sosta|কম দাম|cheap|kom dam)/.test(rest)) {
    intent.sort = "price_low"; intent.chips.push({ key: "sort", label: "↕️ কম দাম আগে" });
    rest = rest.replace(/(সস্তা|sosta|কম দাম|cheap|kom dam)/g, " ");
  } else if (/(সেরা|best|ভালো rating|top rated)/.test(rest)) {
    intent.sort = "rating"; intent.chips.push({ key: "sort", label: "⭐ সেরা rating" });
    rest = rest.replace(/(সেরা|best|ভালো rating|top rated)/g, " ");
  } else if (/(জনপ্রিয়|popular|বেশি বিক্রি)/.test(rest)) {
    intent.sort = "popular"; intent.chips.push({ key: "sort", label: "🔥 জনপ্রিয় আগে" });
    rest = rest.replace(/(জনপ্রিয়|popular|বেশি বিক্রি)/g, " ");
  }
  const stop = ["এর", "মধ্যে", "moddhe", "চাই", "chai", "খুঁজছি", "khujchi", "দোকান", "dokan", "পণ্য", "product", "কিনতে", "kinte", "আছে", "ase", "কি", "ki", "বলো", "bolo", "এ", "তে", "e", "te", "এর মধ্যে"];
  intent.text = rest.split(/\s+/).filter((w) => w.length >= 2 && !stop.includes(w)).join(" ").trim();
  return intent;
}
export const stars = (r: number) => "★".repeat(Math.round(r)) + "☆".repeat(5 - Math.round(r));

// Compress an uploaded image client-side to a small JPEG data URL for DB storage.
export function compressImage(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("canvas"));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = reject;
    img.src = url;
  });
}

export type Customer = { id: number; phone: string; name: string; district: string; district_id?: number; address: string; role?: string; photo_url?: string; notify_orders?: boolean };
export function savedCustomer(): { customer: Customer; token: string } | null {
  try {
    const raw = localStorage.getItem("bm_customer");
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export type CartItem = {
  product_id: number; store_id: number; store_name: string; store_district: string;
  name: string; price: number; image_url: string; qty: number;
  variant_size: string; variant_color: string;
  delivery_same: number; delivery_other: number; free_above: number;
  offer_id?: number; list_price?: number;
};
export function loadCart(): CartItem[] {
  try { return JSON.parse(localStorage.getItem("bm_cart") || "[]"); } catch { return []; }
}
export function saveCart(items: CartItem[]) {
  localStorage.setItem("bm_cart", JSON.stringify(items));
  window.dispatchEvent(new Event("bm-cart"));
}
export const productImages = (p: Product): string[] => {
  try {
    const arr = JSON.parse(p.images || "[]");
    if (Array.isArray(arr) && arr.length) return arr.slice(0, 5);
  } catch { /* ignore */ }
  return p.image_url ? [p.image_url] : [];
};

export function authHeaders(json = false): Record<string, string> {
  const h: Record<string, string> = { "x-owner-token": ownerToken() };
  const c = savedCustomer();
  if (c?.token) h["x-customer-token"] = c.token;
  if (json) h["Content-Type"] = "application/json";
  return h;
}

// Bangla digits -> ASCII (users type ০১৭... on Bangla keyboards)
export const toAsciiDigits = (v: any) =>
  String(v ?? "").replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c)));
export const cleanPhoneInput = (v: any) => toAsciiDigits(v).replace(/[^\d+]/g, "").slice(0, 14);
export const isValidBdPhone = (v: any) => {
  let d = toAsciiDigits(v).replace(/[^\d]/g, "");
  if (/^1[3-9]\d{8}$/.test(d)) d = "0" + d;
  return /^8801[3-9]\d{8}$/.test(d) || /^01[3-9]\d{8}$/.test(d);
};

// Owner WhatsApp for plan upgrades — CHANGE THIS ONE PLACE when owner gives real number.
export const OWNER_WHATSAPP = "8801700000000";
export const PLAN_INFO: Record<string, { name: string; price: number; limit: string }> = {
  free: { name: "Free", price: 0, limit: "৩০টি পণ্য" },
  featured: { name: "Featured", price: 299, limit: "১০০টি পণ্য" },
  pro: { name: "Pro Shop", price: 499, limit: "সীমাহীন পণ্য" },
};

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
  verification_level?: number; doc_verified?: boolean;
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
};
export type Review = { id: number; author: string; rating: number; text: string; created_at: string };
export type Order = {
  id: number; store_id: number; product_id: number | null; product_name: string;
  unit_price: number; qty: number; delivery_charge: number; total: number;
  customer_name: string; phone: string; address: string; note: string;
  status: string; created_at: string; store_name?: string; store_whatsapp?: string;
  delivery_method?: string; district?: string; advance_required?: boolean; order_code?: string;
  variant_size?: string; variant_color?: string;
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

export const isOpenNow = () => { const h = new Date().getHours(); return h >= 8 && h < 22; };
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

export type Customer = { id: number; phone: string; name: string; district: string; district_id?: number; address: string; role?: string };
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

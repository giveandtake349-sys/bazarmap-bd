export type Store = {
  id: number; name: string; type: string; category: string; district: string; area: string;
  whatsapp: string; facebook: string; description: string; hours: string;
  delivery_area: string; delivery_charge: number; lat: number; lng: number; color: string;
  verified: boolean; featured: boolean; hidden?: boolean; is_demo: boolean; rating: number;
  product_count: number; review_count: number; product_names: string;
};
export type Product = { id: number; store_id: number; name: string; price: number; old_price: number | null; category: string; description: string; image_url: string; stock: string };
export type Review = { id: number; author: string; rating: number; text: string; created_at: string };

export const bn = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
export const taka = (n: number) => "৳" + bn(n.toLocaleString("en-IN"));
export const TYPE_BN: Record<string, string> = { real: "আসল দোকান", facebook: "ফেসবুক দোকান", virtual: "ভার্চুয়াল দোকান" };
export const CAT_BN: Record<string, string> = { Fashion: "ফ্যাশন", Electronics: "ইলেকট্রনিক্স", Food: "খাবার", Home: "হোম ডেকর", Beauty: "বিউটি", Grocery: "মুদি বাজার", Services: "সার্ভিস" };
export const CATEGORIES = Object.keys(CAT_BN);
export const DISTRICTS = ["ঢাকা", "চট্টগ্রাম", "খুলনা", "রাজশাহী", "সিলেট", "বরিশাল", "রংপুর", "কুমিল্লা", "নারায়ণগঞ্জ", "গাজীপুর", "ময়মনসিংহ", "কক্সবাজার", "অন্যান্য"];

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

export const isOpenNow = () => { const h = new Date().getHours(); return h >= 8 && h < 22; };
export const stars = (r: number) => "★".repeat(Math.round(r)) + "☆".repeat(5 - Math.round(r));

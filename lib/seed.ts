export type DemoStore = {
  name: string; type: string; category: string; district: string; area: string;
  whatsapp: string; facebook: string; description: string; hours: string;
  delivery_area: string; delivery_charge: number; lat: number; lng: number;
  color: string; verified: boolean; featured: boolean; rating: number;
  products: { name: string; price: number; old_price?: number; description?: string; stock?: string }[];
  reviews: { author: string; rating: number; text: string }[];
};

// Demo stores — every name is labelled ডেমো. WhatsApp numbers are placeholders.
export const DEMO_STORES: DemoStore[] = [
  { name: "মিরপুর ফ্যাশন হাউস (ডেমো)", type: "real", category: "Fashion", district: "ঢাকা", area: "মিরপুর ১০", whatsapp: "8801700000001", facebook: "", description: "ছেলেদের পাঞ্জাবি, টি-শার্ট আর জিন্সের বিশ্বস্ত দোকান। সারাদেশে ক্যাশ অন ডেলিভারি।", hours: "সকাল ১০টা – রাত ১০টা", delivery_area: "সারাদেশ", delivery_charge: 60, lat: 23.8069, lng: 90.3687, color: "#FF3B30", verified: true, featured: true, rating: 4.5,
    products: [{ name: "প্রিমিয়াম পাঞ্জাবি", price: 1450, old_price: 1850, description: "কটন, সব সাইজ" }, { name: "কটন টি-শার্ট", price: 650, old_price: 850 }, { name: "স্লিম ফিট জিন্স", price: 1250 }],
    reviews: [{ author: "রাকিব", rating: 5, text: "কাপড়ের মান খুব ভালো, ডেলিভারি দ্রুত।" }, { author: "তানভীর", rating: 4, text: "দাম অনুযায়ী ভালো।" }] },
  { name: "ধানমন্ডি গ্যাজেট জোন (ডেমো)", type: "facebook", category: "Electronics", district: "ঢাকা", area: "ধানমন্ডি ২৭", whatsapp: "8801700000002", facebook: "https://facebook.com", description: "ইয়ারবাড, স্মার্ট ওয়াচ, চার্জার — অরিজিনাল গ্যাজেট গ্যারান্টি সহ।", hours: "সকাল ১০টা – রাত ৯টা", delivery_area: "ঢাকার ভিতরে", delivery_charge: 50, lat: 23.7561, lng: 90.3742, color: "#007AFF", verified: true, featured: false, rating: 4.7,
    products: [{ name: "ওয়্যারলেস ইয়ারবাড", price: 1290, old_price: 1690 }, { name: "স্মার্ট ওয়াচ", price: 2490, old_price: 3200 }, { name: "ফাস্ট চার্জার ২৫W", price: 550 }],
    reviews: [{ author: "সাকিব", rating: 5, text: "অরিজিনাল প্রোডাক্ট পেয়েছি।" }] },
  { name: "চট্টগ্রাম সি-ফুড বাজার (ডেমো)", type: "real", category: "Food", district: "চট্টগ্রাম", area: "আগ্রাবাদ", whatsapp: "8801700000003", facebook: "", description: "প্রতিদিনের তাজা সামুদ্রিক মাছ ও চিংড়ি, বরফে প্যাক করে ডেলিভারি।", hours: "সকাল ৭টা – রাত ৯টা", delivery_area: "চট্টগ্রাম শহর", delivery_charge: 80, lat: 22.3269, lng: 91.8000, color: "#34C759", verified: false, featured: true, rating: 4.6,
    products: [{ name: "রুপচাঁদা মাছ ১ কেজি", price: 950 }, { name: "বাগদা চিংড়ি ৫০০ গ্রাম", price: 650 }, { name: "ইলিশ ১ কেজি", price: 1450, stock: "low" }],
    reviews: [{ author: "নুসরাত", rating: 5, text: "মাছ একদম তাজা ছিল।" }] },
  { name: "সিলেট টি বাজার (ডেমো)", type: "virtual", category: "Grocery", district: "সিলেট", area: "জিন্দাবাজার", whatsapp: "8801700000004", facebook: "https://facebook.com", description: "বাগানের সেরা চা পাতা ও খাঁটি মধু সরাসরি আপনার বাসায়।", hours: "সকাল ৯টা – রাত ১০টা", delivery_area: "সারাদেশ", delivery_charge: 70, lat: 24.8998, lng: 91.8699, color: "#30B0C7", verified: true, featured: false, rating: 4.9,
    products: [{ name: "প্রিমিয়াম চা পাতা ৫০০ গ্রাম", price: 550, old_price: 650 }, { name: "খাঁটি মধু ১ কেজি", price: 850 }, { name: "গ্রিন টি ২৫০ গ্রাম", price: 420 }],
    reviews: [{ author: "ফারহানা", rating: 5, text: "চায়ের ঘ্রাণ অসাধারণ!" }, { author: "ইমরান", rating: 5, text: "মধু একদম খাঁটি।" }] },
  { name: "রাজশাহী ম্যাংগো পয়েন্ট (ডেমো)", type: "real", category: "Food", district: "রাজশাহী", area: "সাহেব বাজার", whatsapp: "8801700000005", facebook: "", description: "বাগান থেকে সরাসরি হিমসাগর, ল্যাংড়া ও আম্রপালি আম।", hours: "সকাল ৮টা – রাত ১০টা", delivery_area: "সারাদেশ", delivery_charge: 120, lat: 24.3666, lng: 88.6003, color: "#FF9500", verified: false, featured: false, rating: 4.8,
    products: [{ name: "হিমসাগর আম ৫ কেজি", price: 900 }, { name: "ল্যাংড়া আম ৫ কেজি", price: 850 }, { name: "আম্রপালি ১০ কেজি", price: 1600, stock: "out" }],
    reviews: [{ author: "আরিফ", rating: 5, text: "আম খুব মিষ্টি, প্যাকিং ভালো।" }] },
  { name: "খুলনা ফ্রেশ ফিশ (ডেমো)", type: "facebook", category: "Food", district: "খুলনা", area: "ডাকবাংলা", whatsapp: "8801700000006", facebook: "https://facebook.com", description: "রুই, কাতলা, চিংড়ি — প্রতিদিন ভোরের তাজা মাছ।", hours: "সকাল ৬টা – দুপুর ২টা", delivery_area: "খুলনা শহর", delivery_charge: 60, lat: 22.8157, lng: 89.5687, color: "#5856D6", verified: false, featured: false, rating: 4.4,
    products: [{ name: "রুই মাছ ১ কেজি", price: 420 }, { name: "চিংড়ি ৫০০ গ্রাম", price: 650 }],
    reviews: [{ author: "মেহেদী", rating: 4, text: "ভালো, আবার অর্ডার করবো।" }] },
  { name: "রংপুর হোম ডেকর (ডেমো)", type: "virtual", category: "Home", district: "রংপুর", area: "জাহাজ কোম্পানি মোড়", whatsapp: "8801700000007", facebook: "https://facebook.com", description: "ঘর সাজানোর ওয়াল ক্লক, ল্যাম্প ও শোপিস।", hours: "সকাল ৯টা – রাত ৯টা", delivery_area: "সারাদেশ", delivery_charge: 80, lat: 25.7558, lng: 89.2445, color: "#AF52DE", verified: true, featured: false, rating: 4.7,
    products: [{ name: "ওয়াল ক্লক", price: 990, old_price: 1290 }, { name: "টেবিল ল্যাম্প", price: 750 }],
    reviews: [{ author: "শারমিন", rating: 5, text: "ল্যাম্পটা দেখতে খুব সুন্দর।" }] },
  { name: "বরিশাল বিউটি কর্নার (ডেমো)", type: "facebook", category: "Beauty", district: "বরিশাল", area: "সদর রোড", whatsapp: "8801700000008", facebook: "https://facebook.com", description: "অরিজিনাল স্কিনকেয়ার ও মেকআপ প্রোডাক্ট।", hours: "সকাল ১০টা – রাত ৯টা", delivery_area: "সারাদেশ", delivery_charge: 70, lat: 22.7010, lng: 90.3535, color: "#FF2D55", verified: false, featured: true, rating: 4.6,
    products: [{ name: "ভিটামিন সি সিরাম", price: 850, old_price: 1100 }, { name: "সানস্ক্রিন SPF50", price: 650 }, { name: "লিপস্টিক সেট", price: 990 }],
    reviews: [{ author: "তামান্না", rating: 5, text: "প্রোডাক্ট অরিজিনাল, ধন্যবাদ।" }] },
  { name: "কুমিল্লা খাদি হাউস (ডেমো)", type: "real", category: "Fashion", district: "কুমিল্লা", area: "কান্দিরপাড়", whatsapp: "8801700000009", facebook: "", description: "কুমিল্লার বিখ্যাত খাদি পাঞ্জাবি ও শাড়ি।", hours: "সকাল ৯টা – রাত ৯টা", delivery_area: "সারাদেশ", delivery_charge: 60, lat: 23.4683, lng: 91.1789, color: "#A2845E", verified: true, featured: false, rating: 4.8,
    products: [{ name: "খাদি পাঞ্জাবি", price: 1150 }, { name: "খাদি শাড়ি", price: 1850, old_price: 2200 }],
    reviews: [{ author: "হাসান", rating: 5, text: "আসল খাদি, মান দারুণ।" }] },
  { name: "উত্তরা হোম সার্ভিস (ডেমো)", type: "virtual", category: "Services", district: "ঢাকা", area: "উত্তরা সেক্টর ৭", whatsapp: "8801700000010", facebook: "", description: "বাসায় এসে AC সার্ভিস, ইলেকট্রিক ও প্লাম্বিং কাজ।", hours: "সকাল ৮টা – রাত ১০টা", delivery_area: "উত্তরা ও মিরপুর", delivery_charge: 0, lat: 23.8759, lng: 90.3795, color: "#00C7BE", verified: true, featured: false, rating: 4.5,
    products: [{ name: "AC সার্ভিসিং", price: 1200 }, { name: "AC গ্যাস রিফিল", price: 2500 }, { name: "ইলেকট্রিশিয়ান ভিজিট", price: 500 }],
    reviews: [{ author: "কামাল", rating: 4, text: "সময়মতো এসেছে, কাজ ভালো।" }] },
];

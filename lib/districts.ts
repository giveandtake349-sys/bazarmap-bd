// All 64 districts of Bangladesh, grouped by 8 divisions, with approximate
// district-centre coordinates (for map zoom / nearby suggestions).
export type District = { name: string; en: string; lat: number; lng: number };
export type Division = { name: string; en: string; districts: District[] };

export const DIVISIONS: Division[] = [
  { name: "ঢাকা", en: "Dhaka", districts: [
    { name: "ঢাকা", en: "Dhaka", lat: 23.8103, lng: 90.4125 },
    { name: "ফরিদপুর", en: "Faridpur", lat: 23.6071, lng: 89.8429 },
    { name: "গাজীপুর", en: "Gazipur", lat: 23.9999, lng: 90.4203 },
    { name: "গোপালগঞ্জ", en: "Gopalganj", lat: 23.0051, lng: 89.8267 },
    { name: "কিশোরগঞ্জ", en: "Kishoreganj", lat: 24.4447, lng: 90.7766 },
    { name: "মাদারীপুর", en: "Madaripur", lat: 23.1641, lng: 90.1897 },
    { name: "মানিকগঞ্জ", en: "Manikganj", lat: 23.8644, lng: 90.0047 },
    { name: "মুন্সীগঞ্জ", en: "Munshiganj", lat: 23.5422, lng: 90.5305 },
    { name: "নারায়ণগঞ্জ", en: "Narayanganj", lat: 23.6238, lng: 90.5000 },
    { name: "নরসিংদী", en: "Narsingdi", lat: 23.9223, lng: 90.7151 },
    { name: "রাজবাড়ী", en: "Rajbari", lat: 23.7574, lng: 89.6445 },
    { name: "শরীয়তপুর", en: "Shariatpur", lat: 23.2423, lng: 90.4348 },
    { name: "টাঙ্গাইল", en: "Tangail", lat: 24.2513, lng: 89.9167 },
  ]},
  { name: "চট্টগ্রাম", en: "Chattogram", districts: [
    { name: "বান্দরবান", en: "Bandarban", lat: 22.1953, lng: 92.2184 },
    { name: "ব্রাহ্মণবাড়িয়া", en: "Brahmanbaria", lat: 23.9571, lng: 91.1115 },
    { name: "চাঁদপুর", en: "Chandpur", lat: 23.2333, lng: 90.6500 },
    { name: "চট্টগ্রাম", en: "Chattogram", lat: 22.3569, lng: 91.7832 },
    { name: "কুমিল্লা", en: "Cumilla", lat: 23.4607, lng: 91.1809 },
    { name: "কক্সবাজার", en: "Cox's Bazar", lat: 21.4272, lng: 92.0058 },
    { name: "ফেনী", en: "Feni", lat: 23.0159, lng: 91.3976 },
    { name: "খাগড়াছড়ি", en: "Khagrachhari", lat: 23.1193, lng: 91.9847 },
    { name: "লক্ষ্মীপুর", en: "Lakshmipur", lat: 22.9447, lng: 90.8412 },
    { name: "নোয়াখালী", en: "Noakhali", lat: 22.8696, lng: 91.0995 },
    { name: "রাঙ্গামাটি", en: "Rangamati", lat: 22.7324, lng: 92.2985 },
  ]},
  { name: "রাজশাহী", en: "Rajshahi", districts: [
    { name: "বগুড়া", en: "Bogura", lat: 24.8510, lng: 89.3711 },
    { name: "জয়পুরহাট", en: "Joypurhat", lat: 25.0968, lng: 89.0222 },
    { name: "নওগাঁ", en: "Naogaon", lat: 24.7936, lng: 88.9318 },
    { name: "নাটোর", en: "Natore", lat: 24.4206, lng: 88.9853 },
    { name: "চাঁপাইনবাবগঞ্জ", en: "Chapai Nawabganj", lat: 24.5965, lng: 88.2775 },
    { name: "পাবনা", en: "Pabna", lat: 24.0064, lng: 89.2372 },
    { name: "রাজশাহী", en: "Rajshahi", lat: 24.3745, lng: 88.6042 },
    { name: "সিরাজগঞ্জ", en: "Sirajganj", lat: 24.4533, lng: 89.7086 },
  ]},
  { name: "খুলনা", en: "Khulna", districts: [
    { name: "বাগেরহাট", en: "Bagerhat", lat: 22.6516, lng: 89.7859 },
    { name: "চুয়াডাঙ্গা", en: "Chuadanga", lat: 23.6401, lng: 88.8418 },
    { name: "যশোর", en: "Jashore", lat: 23.1664, lng: 89.2081 },
    { name: "ঝিনাইদহ", en: "Jhenaidah", lat: 23.5448, lng: 89.1539 },
    { name: "খুলনা", en: "Khulna", lat: 22.8456, lng: 89.5403 },
    { name: "কুষ্টিয়া", en: "Kushtia", lat: 23.9013, lng: 89.1204 },
    { name: "মাগুরা", en: "Magura", lat: 23.4873, lng: 89.4198 },
    { name: "মেহেরপুর", en: "Meherpur", lat: 23.7623, lng: 88.6318 },
    { name: "নড়াইল", en: "Narail", lat: 23.1725, lng: 89.5127 },
    { name: "সাতক্ষীরা", en: "Satkhira", lat: 22.7185, lng: 89.0705 },
  ]},
  { name: "বরিশাল", en: "Barishal", districts: [
    { name: "বরগুনা", en: "Barguna", lat: 22.1596, lng: 90.1259 },
    { name: "বরিশাল", en: "Barishal", lat: 22.7010, lng: 90.3535 },
    { name: "ভোলা", en: "Bhola", lat: 22.6859, lng: 90.6482 },
    { name: "ঝালকাঠি", en: "Jhalokathi", lat: 22.6406, lng: 90.1987 },
    { name: "পটুয়াখালী", en: "Patuakhali", lat: 22.3596, lng: 90.3299 },
    { name: "পিরোজপুর", en: "Pirojpur", lat: 22.5791, lng: 89.9759 },
  ]},
  { name: "সিলেট", en: "Sylhet", districts: [
    { name: "হবিগঞ্জ", en: "Habiganj", lat: 24.3745, lng: 91.4155 },
    { name: "মৌলভীবাজার", en: "Moulvibazar", lat: 24.4829, lng: 91.7774 },
    { name: "সুনামগঞ্জ", en: "Sunamganj", lat: 25.0658, lng: 91.3950 },
    { name: "সিলেট", en: "Sylhet", lat: 24.9045, lng: 91.8611 },
  ]},
  { name: "রংপুর", en: "Rangpur", districts: [
    { name: "দিনাজপুর", en: "Dinajpur", lat: 25.6279, lng: 88.6332 },
    { name: "গাইবান্ধা", en: "Gaibandha", lat: 25.3288, lng: 89.5281 },
    { name: "কুড়িগ্রাম", en: "Kurigram", lat: 25.8054, lng: 89.6362 },
    { name: "লালমনিরহাট", en: "Lalmonirhat", lat: 25.9923, lng: 89.2847 },
    { name: "নীলফামারী", en: "Nilphamari", lat: 25.9310, lng: 88.8560 },
    { name: "পঞ্চগড়", en: "Panchagarh", lat: 26.3411, lng: 88.5542 },
    { name: "রংপুর", en: "Rangpur", lat: 25.7439, lng: 89.2752 },
    { name: "ঠাকুরগাঁও", en: "Thakurgaon", lat: 26.0337, lng: 88.4617 },
  ]},
  { name: "ময়মনসিংহ", en: "Mymensingh", districts: [
    { name: "জামালপুর", en: "Jamalpur", lat: 24.9375, lng: 89.9378 },
    { name: "ময়মনসিংহ", en: "Mymensingh", lat: 24.7471, lng: 90.4203 },
    { name: "নেত্রকোনা", en: "Netrokona", lat: 24.8700, lng: 90.7279 },
    { name: "শেরপুর", en: "Sherpur", lat: 25.0205, lng: 90.0153 },
  ]},
];

export const ALL_DISTRICTS: (District & { division: string })[] =
  DIVISIONS.flatMap((d) => d.districts.map((x) => ({ ...x, division: d.name })));

export const DISTRICT_NAMES: string[] = ALL_DISTRICTS.map((d) => d.name);

// Build-time / runtime sanity: Bangladesh has exactly 64 districts.
if (DISTRICT_NAMES.length !== 64 || new Set(DISTRICT_NAMES).size !== 64) {
  throw new Error(`District list must contain 64 unique districts, got ${DISTRICT_NAMES.length}`);
}

export const districtInfo = (name: string) => ALL_DISTRICTS.find((d) => d.name === name);

export function nearbyDistricts(name: string, n = 5): (District & { division: string })[] {
  const me = districtInfo(name);
  if (!me) return [];
  const dist = (d: District) => Math.hypot(d.lat - me.lat, d.lng - me.lng);
  return ALL_DISTRICTS.filter((d) => d.name !== name).sort((a, b) => dist(a) - dist(b)).slice(0, n);
}

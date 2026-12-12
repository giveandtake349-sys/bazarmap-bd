# BazarMap BD — A-Z System Plan (single source of truth)

Live: https://bazarmap-bd.onrender.com · Stack: Next.js 15 + Neon Postgres + Leaflet/OSM
Design: Design 1 iOS Clean, small buttons, SOLID tab bar (no glass), Bangla-first.
Income: subscription only (Free / Featured ৳299 / Pro ৳499), NO commission.
Excluded by user: live-video shopping, trust score, probashi bazar. Do not build.
REMOVED by user Dec 12, 2026: damadam (bargain offers) — all UI/API removed
(/api/offers returns 410); legacy DB table/columns remain unused, never exposed.
Differentiators: map shop logo+name, public price+delivery total, price comparison
across nearby shops, one-tap COD order.

## 1. Accounts / Auth
- ONE account per person (Amazon style): phone (01/+880/Bangla digits) + 4-digit PIN.
- Register: name, phone, district (64, searchable, default Dhaka resolves), PIN +
  confirm PIN, terms checkbox. Duplicate phone -> banner + switch to login.
- Login: phone+PIN, wrong PIN error, no-account -> switch to register, forgot PIN
  -> admin reset guidance. PIN HMAC-hashed, login rate-limited, server logout
  invalidates session, 90-day session token in localStorage.
- Guest: browse/search/map/cart/guest checkout/order-code tracking ONLY.
  Gated (login prompt, no data leak): orders list, favorites, follows,
  seller dashboard, add-store, profile data. APIs enforce (401/empty), not just UI.

## 2. Profile / Settings
- Profile: header, My Orders, Favorites, Addresses, prominent
  "🏪 Become a Seller" card (or My Shop + status if seller), Settings row.
- Settings: edit profile (name/photo/district), addresses, change PIN,
  order-update notifications toggle (DB), language preference, Privacy Policy,
  Terms, Return/Refund, Help/WhatsApp, About, version, logout, delete account
  (PIN confirm, shops hidden). Guest sees policy/help/about only.

## 3. Become Seller onboarding (6 steps, draft auto-save)
1 Shop info (name, type real/FB/virtual, category, logo, cover)
2 Address (district_id FK, area, address, map pin lat/lng)
3 Contact + hours (WhatsApp, open/close, open days, announcement)
4 Verification (see §4)  5 Payment+delivery (bKash, same/other charge,
   free-above, advance flag)  6 Review + agreement -> submit -> pending screen.
- Store bound to seller account (seller_id); any device login recovers shop,
  products, orders. Legacy device-token stores claimed on login.

## 4. Verification + name-match rule
- Level 1 (go live): WhatsApp + (FB Page 500+ followers OR trade license).
- Level 2 Verified Pro (optional): + NID/Passport (HMAC hash + last4 only,
  photo admin-only deletable, full number never in API).
- NAME MATCH: store name must match FB Page name or trade-license name
  (normalized compare). Mismatch -> account opens, store `name_mismatch`,
  NOT public, product posting API-blocked (403), dashboard notice, edit+resubmit.
- Rename after approval to unmatched name -> held for admin re-approval.
- Admin queue: names side-by-side ✔/✕, approve blocked on mismatch,
  override approve with reason, reject with reason, doc verify, PIN reset,
  plan activation, store delete, stats.

## 5. Home feed (hybrid)
Header + district selector, AI intent search card + voice, trending chips,
promo carousel, compact map (max 5 logo+name chips, collision avoidance),
category row, Flash Sale countdown, today's offers, recently viewed, for-you,
LIVE shops, followed shops/products, open-now shops, nearby shops,
NEW: "⚖️ দাম তুলনা করে কিনুন" section (real products with comparisons;
hide when empty).
Sections hide when empty — never fake data.

## 6. Map
- Shop chips = profile logo (round) + shop name + status (●LIVE / ●খোলা / ★).
  Tap chip/name -> storefront product page DIRECTLY (no preview card).
- Declutter by zoom + pixel collision; others = dots. District pick zooms
  (DB coordinates). Full map tab: search + category chips + store list +
  64-district grid. Compact home map: max 5 chips.

## 7. Search / intent / voice
- Intent parse (Bangla/Banglish): district, area, category, max price
  ("১৫০০ টাকার মধ্যে"), sort (সস্তা/সেরা/জনপ্রিয়); removable chips.
- Suggestions dropdown (districts/stores/products). Voice: Web Speech bn-BD,
  graceful fallback. Search results: grouped similar products with
  "৳X থেকে শুরু · N দোকানে আছে" compare entry (see §10).

## 8. Shop storefront (= product page)
Cover, logo, name, Verified/Pro badge, area/district, rating, sold, open/closed,
announcement, stats, Follow, WhatsApp/call, delivery/COD info, category tabs
(All/real categories/Offers/Reviews/About), in-shop search+sort, product grid
first, reviews+form, related shops (logo+name rows), sticky header + bottom bar.

## 9. Product detail (one scrolling page)
Gallery+thumbs, title/rating/reviews/sold/favorites, price+old price+discount,
stock state, size/color variants, qty, delivery district selector + charge +
estimate + COD + return + warranty + free-above, seller card (logo+name ->
storefront), NEW price-comparison section,
order form / one-tap confirm sheet, description/tags, reviews+form,
same-store row + "সব পণ্য", related grid. Sticky bar: WhatsApp/Cart/Buy Now.
Public price rule: price + delivery + total always visible; "inbox" nowhere.

## 10. Price comparison (NEW)
- Product page "⚖️ কাছের দোকানে এই পণ্য": similar products in OTHER verified
  shops (same category + name/tag token similarity, honest matching only).
  Row: shop logo+name, area/district, price, delivery to customer district,
  TOTAL, rating; sorted by total, cheapest highlighted "সবচেয়ে কম";
  includes current product row for fair compare; tap -> that product.
  Hidden if no similar product exists.
- Search: similar products grouped, "৳X থেকে শুরু · N দোকানে আছে", tap opens
  cheapest product (its page shows full comparison).
- Demo data: similar demo products across demo shops so feature is visible.

## 11. Damadam / bargain offers — REMOVED (user order, Dec 12, 2026)
- Feature fully removed: product-page offer box/button, badges, home section,
  seller offer inbox + settings/toggles, add-product checkbox, Account list,
  cart agreed-price labels. /api/offers returns 410 Gone for all methods.
- Legacy offers table + damadam columns may remain in production DB unused;
  API responses strip those fields; existing orders are unaffected.
- Do NOT rebuild unless user explicitly asks again.

## 12. Cart / checkout
- Multi-product, grouped by store, per-store delivery (same/other/free-above/
  pickup/own), qty stepper, guest + logged-in checkout, per-item orders with
  order codes, partial failure keeps remaining items, WhatsApp confirm per store.
- One-tap: Buy Now with saved address -> confirm sheet (COD total) -> order.
- Repeat order "🔁 আবার কিনুন" from history (variant preserved, to cart).

## 13. Orders / delivery / COD
- Statuses: new -> confirmed -> courier_booked -> shipped -> delivered /
  cancelled / returned. Stock decrement on order, restore on cancel/return,
  sold_count on delivered.
- Delivery: courier (manual Pathao/RedX/Steadfast, copy-ready booking summary),
  own (same district), pickup. Charges per store (default 60/120, free >=1000).
  COD primary; advance-charge flag. Guest tracking: order code + phone.
- Seller inbox with status updates + courier summary copy.

## 14. Seller dashboard
Stats (views/WA/call/orders/new/sales), order inbox,
shop cards (status, plan, LIVE toggle 2h, edit all fields,
product manage: add rich product (5 images, brand, subcategory,
variants, stock qty, weight, return, warranty, tags, SKU),
stock toggle, delete), upgrade request, verification resubmit.

## 15. Reviews / favorites / follows / reports
- Product + store reviews (rating avg/count). Favorites + follows
  account-linked (guest gated, claimed on login), follower counts,
  followed shops/products on home. Report store -> admin.

## 16. Subscription plans
Free 30 products / Featured ৳299 100 / Pro ৳499 unlimited. Comparison page,
upgrade request -> WhatsApp+bKash manual -> admin activates 30 days,
ranking Pro>Featured>Free on map/home/search/products, badge, product limit
API-enforced, expiry auto-downgrade + renewal reminder. Featured/Pro needs
Level 2. OWNER_WHATSAPP placeholder in lib/ui.ts (one place) until owner number.

## 17. Districts / data model
- districts table: 64 rows (bn/en/division/lat/lng), stores/orders/customers
  district_id FK, API with store counts JOIN, server validates ids.
- Tables: stores, products, orders, reviews, reports, customers,
  customer_sessions, customer_addresses, favorites, shop_follows, districts,
  rate_events, store_views. (Legacy offers table from removed damadam may
  remain in production DB, unused.) Relationships via FKs above;
  stores.seller_id -> customers.

## 18. Images / security / SEO / states
- Image upload client-compressed data-URL (<=420KB) or https URL, validated.
- Security: PIN/doc HMAC, rate limits (orders/products/login), honeypot,
  owner/seller auth checks on every mutation, no secrets in repo, admin key
  server-side. SEO/OG site-level meta; share button (native/copy).
- Every screen: skeleton loading, empty state with action, Bangla error toast,
  no dead buttons, mobile no-overflow.

## 19. API list
GET /api/stores (?mine) · POST /api/stores · GET/PATCH/DELETE /api/stores/[id]
POST /api/stores/[id]/track · GET/POST /api/products · GET/PATCH/DELETE
/api/products/[id] (GET now also returns comparison) · POST/GET /api/orders
(?seller) · PATCH /api/orders/[id] · POST /api/orders/track
GET/POST/PATCH /api/offers -> 410 Gone (damadam removed) · GET /api/districts
POST /api/customers/register|login|logout · GET/PATCH/DELETE /api/customers/me
GET/POST/DELETE /api/customers/addresses · GET/POST /api/favorites
GET/POST /api/follows · POST /api/reviews · POST /api/reports · /api/admin

## 20. Regression checklist (run live every pass)
[ ] Home 200, districts=64, demo stores=10 after cleanup
[ ] Guest: orders/favorites/follows gated; cart+guest order+track OK
[ ] Signup (default district, Bangla digits) -> logout -> login; wrong PIN
[ ] Seller onboarding -> pending not public -> admin approve -> live;
    name mismatch blocks product+live; fix name -> approve -> live
[ ] Seller re-login other device recovers shop/orders
[ ] Map chips logo+name, tap -> storefront; compact map <=5 chips
[ ] Intent search price/district/category; voice fallback
[ ] Product page: variants, delivery total, comparison sorted by total with
    cheapest highlighted; /api/offers returns 410, no damadam UI/badges/fields
[ ] Cart multi-store checkout; one-tap buy; repeat order
[ ] Order status flow; stock decrement/restore; sold count
[ ] Plan upgrade request -> admin activate -> ranking; expiry downgrade
[ ] Settings: profile/PIN/notify/policy/delete; cleanup test data

## Gaps found in this audit (fix in this pass)
1. Price comparison: build per §10. (Damadam built then REMOVED by user
   Dec 12, 2026 — see §11.)
2. Product cards show price only -> add delivery/total hint.
3. Search results have no compare grouping -> add (§7/§10).
4. Home has no differentiator sections -> add (§5).
5. OWNER_WHATSAPP placeholder (known, awaiting owner number — not fake-fixed).
6. Language toggle saves preference, UI stays Bangla (labelled honestly).

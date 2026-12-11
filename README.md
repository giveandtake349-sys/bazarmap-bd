# BazarMap BD

বাংলাদেশের ম্যাপে সব দোকান — আসল দোকান, ফেসবুক দোকান আর ভার্চুয়াল দোকান pin হয়ে থাকবে।
ক্রেতা pin-এ click করে shop page দেখবে, পণ্য দেখবে, WhatsApp-এ সরাসরি message করবে।
Seller free দোকান যোগ করতে পারবে।

## Stack
Next.js (App Router) + Neon Postgres + Leaflet/OpenStreetMap. Bangla-first, premium iOS style, solid bottom tab bar.

## Run locally
```bash
npm install
cp .env.example .env   # set DATABASE_URL and ADMIN_KEY
npm run dev
```
Demo stores (labelled ডেমো) seed automatically on first request when the stores table is empty.

## Deploy
- Render: `render.yaml` blueprint (free plan). Set `DATABASE_URL` and `ADMIN_KEY` env vars in the dashboard.
- Vercel: import the repo, framework Next.js, set the same env vars.

## Pricing (display only)
Free basic store · Featured Pin ৳299/month · Pro Shop ৳499/month — upgrade via WhatsApp contact, no in-app payment.

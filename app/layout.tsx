import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "BazarMap BD — বাংলাদেশের ম্যাপে সব দোকান",
  description: "বাংলাদেশের ম্যাপে আসল দোকান, ফেসবুক দোকান আর ভার্চুয়াল দোকান — pin-এ click করে shop দেখুন, WhatsApp-এ message করুন। Seller-রা free দোকান যোগ করুন।",
  metadataBase: new URL("https://bazarmap-bd.onrender.com"),
  openGraph: {
    title: "BazarMap BD — ৬৪ জেলার বাজার এক map-এ",
    description: "আসল দোকান, Facebook দোকান, virtual দোকান — পণ্য দেখুন, COD অর্ডার করুন, WhatsApp-এ message করুন।",
    type: "website", locale: "bn_BD", siteName: "BazarMap BD",
  },
  twitter: { card: "summary_large_image", title: "BazarMap BD", description: "৬৪ জেলার দোকান এক map-এ।" },
  keywords: ["BazarMap BD", "বাংলাদেশ বাজার", "online shop Bangladesh", "COD", "64 district"],
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body>{children}</body>
    </html>
  );
}

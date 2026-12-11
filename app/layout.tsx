import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "BazarMap BD — বাংলাদেশের ম্যাপে সব দোকান",
  description: "বাংলাদেশের ম্যাপে আসল দোকান, ফেসবুক দোকান আর ভার্চুয়াল দোকান — pin-এ click করে shop দেখুন, WhatsApp-এ message করুন। Seller-রা free দোকান যোগ করুন।",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body>{children}</body>
    </html>
  );
}

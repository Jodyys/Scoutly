import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-serif",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Scoutly", template: "%s | Scoutly" },
  description: "Asisten pencarian kerja, evaluasi kecocokan AI, dan persiapan lamaran pribadi Anda.",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Scoutly" },
};

export const viewport: Viewport = {
  themeColor: "#F4F5F7",
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${playfair.variable} ${jakarta.variable}`}>
      <body>
        <a className="skip-link" href="#utama">Lewati ke konten</a>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}

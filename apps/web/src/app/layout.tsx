import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Scoutly", template: "%s | Scoutly" },
  description: "Asisten pencarian kerja, evaluasi kecocokan AI, dan persiapan lamaran pribadi Anda.",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Scoutly" },
};

export const viewport: Viewport = {
  themeColor: "#007AFF",
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <a className="skip-link" href="#utama">Lewati ke konten</a>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}

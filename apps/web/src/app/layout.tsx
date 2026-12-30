import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AutoApply", template: "%s | AutoApply" },
  description: "Ruang kerja untuk pencarian kerja Anda.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><a className="skip-link" href="#utama">Lewati ke konten</a>{children}</body></html>;
}

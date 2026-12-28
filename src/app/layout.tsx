import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "晴空商店街 — Sunlit Street",
  description:
    "在阳光明媚的海滨小岛上铺设石板步行街，经营咖啡馆、面包房、拉面屋、书店、百货与影院，扩建你的繁华商店街。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#E0F2FE] text-[#2F2A26] font-sans selection:bg-amber-200 selection:text-[#2F2A26]">
        {children}
      </body>
    </html>
  );
}

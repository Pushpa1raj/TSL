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
  title: "TSL Season 3 | Live Cricket Auction",
  description:
    "Official real-time cricket player auction platform for TSL Season 3 featuring live WebGL2 Liquid Glass broadcasting, captain bidding, and tournament squad management.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col text-slate-50 selection:bg-fuchsia-400/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}

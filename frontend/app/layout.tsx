import type { Metadata } from "next";
import Link from "next/link";
import { Noto_Sans, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";

const notoSans = Noto_Sans({ variable: "--font-noto-sans", subsets: ["latin"], display: "swap" });
const notoDeva = Noto_Sans_Devanagari({
  variable: "--font-noto-deva",
  subsets: ["devanagari"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kambal Run",
  description: "Claim a share of a night shelter's winter request, and deliver it.",
};

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="22" height="16" rx="3" fill="var(--primary)" />
      <path d="M3 12h22M3 17h22" stroke="var(--bg)" strokeWidth="1.5" />
      <path d="M19 6v16" stroke="var(--bg)" strokeWidth="1.5" />
    </svg>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${notoSans.variable} ${notoDeva.variable}`}>
      <body className="min-h-screen">
        <header className="border-b border-border bg-surface">
          <div className="mx-auto flex max-w-[720px] items-center px-4 py-2">
            <Link href="/" className="flex min-h-11 items-center gap-2 text-lg font-semibold">
              <Logo />
              Kambal Run
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-[720px] px-4 py-6">{children}</main>
      </body>
    </html>
  );
}

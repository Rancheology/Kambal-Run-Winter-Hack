import type { Metadata } from "next";
import Header from "@/components/Header";
import { Mukta } from "next/font/google";
import "./globals.css";

// One family covers Latin and Devanagari.
const mukta = Mukta({ variable: "--font-mukta", subsets: ["latin", "devanagari"], weight: ["400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: "Kambal Run",
  description: "Claim a share of a night shelter's winter request, and deliver it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={mukta.variable}>
      <body className="min-h-screen">
        <Header />
        <main className="mx-auto max-w-[720px] px-4 py-6">{children}</main>
        <footer className="mx-auto flex max-w-[720px] flex-col gap-1 px-4 pb-8 text-xs text-text-muted md:max-w-[calc(1200px+4rem)] md:px-8">
          <p>Built on AWS: Amazon Bedrock (Nova), DynamoDB, Step Functions, Lambda, API Gateway, Amplify</p>
          <p>Shelters in this demo are simulated.</p>
        </footer>
      </body>
    </html>
  );
}

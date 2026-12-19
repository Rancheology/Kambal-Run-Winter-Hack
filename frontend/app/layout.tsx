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

const api = process.env.NEXT_PUBLIC_API_URL;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={mukta.variable}>
      {api && <link rel="preconnect" href={new URL(api).origin} crossOrigin="anonymous" />}
      <body className="min-h-screen">
        <Header />
        <main className="mx-auto max-w-[720px] px-4 py-6">{children}</main>
        <footer className="mt-6 border-t border-border">
          <div className="shell py-5 text-center text-xs text-text-muted">
            <p>Built on AWS: Amazon Bedrock (Nova), DynamoDB, Step Functions, Lambda, API Gateway, Amplify • Real-time shelter status.</p>
            <p>Shelters in this demo are simulated.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

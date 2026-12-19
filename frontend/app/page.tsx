"use client";
import Link from "next/link";
import { ArrowRight, HandHeart, ClipboardList, AlertTriangle } from "lucide-react";
import HeroArt from "@/components/HeroArt";
import TonightStats from "@/components/TonightStats";
import { useNeeds } from "@/lib/tonight";

const links = [
  { href: "/v", label: "I want to help", who: "For volunteers who can carry blankets tonight.", icon: HandHeart },
  { href: "/coordinator", label: "Coordinator", who: "For shelter staff who post tonight's request.", icon: ClipboardList },
  { href: "/uncovered", label: "Uncovered tonight", who: "For anyone who wants to see where help is still missing.", icon: AlertTriangle },
];

export default function Home() {
  const { data, error } = useNeeds();
  return (
    <div className="wide flex flex-col gap-6">
      <div className="grid items-center gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-3">
          <h1 className="max-w-[24ch] text-[32px] font-bold leading-tight lg:text-5xl">
            Tonight the cold reaches every bed that has no blanket on it.
          </h1>
          <p className="max-w-[60ch] text-lg text-text-muted">
            Kambal Run splits a shelter&apos;s blanket request into pieces that volunteers claim, so each blanket has exactly one person
            bringing it.
          </p>
          <Link href="/tonight" className="mt-2 flex min-h-11 w-fit items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-on-primary">
            See tonight live
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="hidden justify-center lg:flex">
          <HeroArt />
        </div>
      </div>
      <TonightStats needs={data} error={!!error} />
      <nav className="grid gap-3 md:grid-cols-3">
        {links.map(({ href, label, who, icon: Icon }) => (
          <Link key={href} href={href} className="card flex min-h-14 flex-col gap-1 p-4">
            <Icon size={24} aria-hidden="true" className="text-primary" />
            <span className="text-lg font-semibold">{label}</span>
            <span className="text-sm text-text-muted">{who}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

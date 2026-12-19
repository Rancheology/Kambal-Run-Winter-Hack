"use client";
import Link from "next/link";
import { ArrowRight, HandHeart, ClipboardList, AlertTriangle } from "lucide-react";
import TonightStats from "@/components/TonightStats";
import { getNeeds } from "@/lib/api";
import { usePoll } from "@/lib/poll";

const links = [
  { href: "/v", label: "I want to help", who: "For volunteers who can carry blankets tonight.", icon: HandHeart },
  { href: "/coordinator", label: "Coordinator", who: "For shelter staff who post tonight's request.", icon: ClipboardList },
  { href: "/uncovered", label: "Uncovered tonight", who: "For anyone who wants to see where help is still missing.", icon: AlertTriangle },
];

export default function Home() {
  const { data, error } = usePoll(getNeeds);
  return (
    <div className="wide flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h1 className="max-w-[24ch] text-[32px] font-bold leading-tight lg:text-5xl">
          Tonight the cold reaches every bed that has no blanket on it.
        </h1>
        <p className="max-w-[60ch] text-lg text-text-muted">
          Kambal Run splits a shelter&apos;s blanket request into pieces that volunteers claim, so each blanket has exactly one person
          bringing it.
        </p>
      </div>
      <TonightStats needs={data} error={!!error} />
      <Link href="/tonight" className="flex min-h-11 w-fit items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-on-primary">
        See tonight live
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
      <nav className="grid gap-3 md:grid-cols-3">
        {links.map(({ href, label, who, icon: Icon }) => (
          <Link key={href} href={href} className="card flex min-h-14 flex-col gap-1 p-4">
            <Icon size={24} aria-hidden="true" className="text-text-muted" />
            <span className="text-lg font-semibold">{label}</span>
            <span className="text-sm text-text-muted">{who}</span>
          </Link>
        ))}
      </nav>
      <p className="text-sm text-text-muted">Shelters in this demo are simulated.</p>
    </div>
  );
}

"use client";
import { CheckCircle2, Footprints, PackageOpen, Shirt } from "lucide-react";
import type { Need } from "@/lib/api";
import { totals } from "@/lib/tonight";
import StatCard from "./StatCard";

export default function TonightStats({ needs, error }: { needs: Need[] | null; error: boolean }) {
  const t = needs ? totals(needs) : null;
  return (
    <section aria-label="Tonight's totals">
      <p className="mb-2 text-sm text-text-muted">
        {t ? "Blankets and warm clothes, tonight" : error ? "Couldn't load tonight's numbers. Retrying…" : "Loading tonight's numbers…"}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Shirt} label="Needed" value={t?.needed ?? null} />
        <StatCard icon={Footprints} label="On the way" value={t?.claimed ?? null} />
        <StatCard icon={CheckCircle2} label="Delivered" value={t?.delivered ?? null} />
        <StatCard icon={PackageOpen} label="Still uncovered" value={t?.uncovered ?? null} />
      </div>
    </section>
  );
}

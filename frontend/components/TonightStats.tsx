"use client";
import { CheckCircle2, PackageOpen, Shirt, Truck } from "lucide-react";
import type { Need } from "@/lib/api";
import { plural } from "@/lib/format";
import { recentNeeds, sparkSeries, totals, volunteersEnRoute } from "@/lib/tonight";
import StatCard from "./StatCard";

export default function TonightStats({ needs, error }: { needs: Need[] | null; error: boolean }) {
  const t = needs ? totals(needs) : null;
  const s = needs ? sparkSeries(needs) : undefined;
  const fresh = needs ? recentNeeds(needs).reduce((a, n) => a + n.total, 0) : 0;
  return (
    <section aria-label="Tonight's totals">
      {/* once loaded the caption is read-only for screen readers; the cards speak for themselves */}
      <p className={t ? "sr-only" : "mb-2 text-sm text-text-muted"}>
        {t ? "Blankets and warm clothes, tonight" : error ? "Couldn't load tonight's numbers. Retrying…" : "Loading tonight's numbers…"}
      </p>
      <div className="grid gap-3 min-[320px]:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Shirt} label="Needed Tonight" value={t?.needed ?? null} color="text-primary" spark={s?.needed}
          extra={fresh > 0 ? `+${fresh.toLocaleString("en-IN")} new requests` : undefined} sub="Blankets & jackets across shelters" />
        <StatCard icon={Truck} label="On The Way" value={t?.claimed ?? null} color="text-seg-way" spark={s?.way}
          sub={needs ? `Claimed by ${plural(volunteersEnRoute(needs), "Volunteers")} en route` : undefined} />
        <StatCard icon={CheckCircle2} label="Delivered & Warm" value={t?.delivered ?? null} color="text-seg-delivered" spark={s?.delivered} sub="Delivered to beds tonight" />
        <StatCard icon={PackageOpen} label="Still Uncovered" value={t?.uncovered ?? null} color="text-seg-needed" spark={s?.uncovered}
          alert={(t?.uncovered ?? 0) > 0} sub="Needs urgent volunteer claims" />
      </div>
    </section>
  );
}

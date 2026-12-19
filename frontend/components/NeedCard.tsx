import { Package } from "lucide-react";
import type { ReactNode } from "react";
import type { Need } from "@/lib/api";
import CountdownChip from "./CountdownChip";
import SegmentedBar from "./SegmentedBar";
import { fmt } from "@/lib/tonight";

const HINDI: Record<string, string> = {
  blanket: "कंबल",
  quilt: "रजाई",
  sweater: "स्वेटर",
  jacket: "जैकेट",
  jacket_child: "जैकेट",
  jacket_adult: "जैकेट",
  socks: "मोज़े",
  cap: "टोपी",
  mattress: "गद्दा",
};

export function hindiFor(item: string): string | undefined {
  const k = item.toLowerCase().trim();
  return HINDI[k];
}

export default function NeedCard({ need, children }: { need: Need; children?: ReactNode }) {
  const hi = hindiFor(need.item);
  return (
    <article className="card p-4">
      <div className="flex items-start gap-2">
        <Package size={20} className="mt-1 shrink-0 text-warning-text" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-semibold">
            {need.itemLabel}
            {hi && <span lang="hi"> ({hi})</span>}
          </h2>
          <p className="tabular-nums text-2xl font-bold">
            {fmt(need.remaining)} left of {fmt(need.total)}
          </p>
          <p className="text-sm text-text-muted">
            {need.shelterName}, {need.shelterArea}
          </p>
        </div>
      </div>
      <div className="my-3">
        <div aria-hidden="true">
          <SegmentedBar delivered={need.delivered} pending={need.pending} remaining={need.remaining} />
        </div>
        <p className="tabular-nums mt-1 text-sm text-text-muted">
          {fmt(need.delivered)} delivered · {fmt(need.pending)} on the way · {fmt(need.remaining)} left
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <div>
          <CountdownChip deadline={need.deadline} />
        </div>
        {children}
      </div>
    </article>
  );
}

import { BedDouble, Layers, Package, Shirt, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Need } from "@/lib/api";
import { fmt, shelterShort } from "@/lib/tonight";
import DeadlineChip from "./DeadlineChip";
import { hindiFor } from "./NeedCard";
import IconTile from "./IconTile";
import SegmentedBar from "./SegmentedBar";

const ICONS: Record<string, LucideIcon> = { blanket: Layers, quilt: Layers, mattress: BedDouble, jacket: Shirt, jacket_child: Shirt, jacket_adult: Shirt, sweater: Shirt };
export const itemIcon = (item: string): LucideIcon => ICONS[item.toLowerCase().trim()] ?? Package;

// Volunteer's open-need card (UI v3). NeedCard stays as it is for the coordinator board.
export default function ShelterNeedCard({ need, children }: { need: Need; children?: ReactNode }) {
  const hi = hindiFor(need.item);
  return (
    <article className="card flex flex-col overflow-hidden">
      <div className="border-b border-border bg-bg/40 px-4 py-3">
        <p className="font-semibold">
          {shelterShort(need.shelterName)} • {need.shelterArea}
        </p>
        <p className="text-xs text-text-muted">{need.shelterName}</p>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <IconTile icon={itemIcon(need.item)} />
          <h3 className="text-xl font-semibold">
            {need.itemLabel}
            {hi && <span lang="hi"> ({hi})</span>}
          </h3>
        </div>
        <p className="tabular-nums text-2xl font-bold">
          {fmt(need.remaining)} left of {fmt(need.total)} needed
        </p>
        <div aria-hidden="true">
          <SegmentedBar delivered={need.delivered} pending={need.pending} remaining={need.remaining} />
        </div>
        <p className="tabular-nums text-sm">
          <span className="text-seg-delivered">{fmt(need.delivered)} delivered</span> • <span className="text-seg-way">{fmt(need.pending)} en route</span> •{" "}
          <span className="text-seg-needed">{fmt(need.remaining)} remaining</span>
        </p>
        <div>
          <DeadlineChip deadline={need.deadline} label="Deliver by" />
        </div>
        <div className="border-t border-border pt-3">{children}</div>
        {need.forWhom && <p className="text-center text-xs text-text-muted">For {need.forWhom}</p>}
      </div>
    </article>
  );
}

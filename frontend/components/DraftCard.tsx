import { AlertTriangle, Check, Layers, Package, Shirt } from "lucide-react";
import type { Confidence, DraftNeed } from "@/lib/api";
import { hindiFor } from "./NeedCard";

type Props = { id: string; n: number; draft: DraftNeed; onChange: (next: DraftNeed) => void; manual?: boolean };

const TONE: Record<Confidence, string> = {
  high: "text-success",
  medium: "text-warning-text",
  low: "text-danger",
};

const input = "h-11 w-full rounded-lg border border-border-strong bg-bg/40 px-3";

function remaining(deadline: string | null) {
  const m = Math.floor((new Date(deadline ?? "").getTime() - Date.now()) / 60000);
  if (Number.isNaN(m)) return "";
  return m < 0 ? "past deadline" : m < 60 ? `${m}m remaining` : `${Math.floor(m / 60)}h ${m % 60}m remaining`;
}

export default function DraftCard({ id, n, draft, onChange, manual }: Props) {
  const set = (p: Partial<DraftNeed>) => onChange({ ...draft, ...p });
  const hi = hindiFor(draft.item);
  const Icon = draft.item === "blanket" ? Layers : draft.item.startsWith("jacket") ? Shirt : Package;
  const Flag = draft.confidence === "high" ? Check : AlertTriangle;
  const field = (name: string, label: string, el: React.ReactNode, hint?: string) => (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={`${id}-${name}`} className="text-sm text-text-muted">
          {label}
        </label>
        {hint && <span className="text-xs tabular-nums text-warning-text">{hint}</span>}
      </div>
      {el}
    </div>
  );
  return (
    <article className="card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Icon size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold">
            Item {n}{draft.itemLabel && `: ${draft.itemLabel}`}
            {hi && <span lang="hi"> ({hi})</span>}
          </h3>
          {!manual && (
            <>
              <p className={`flex items-center gap-1 text-xs ${TONE[draft.confidence]}`}>
                <Flag size={12} aria-hidden="true" />
                {draft.confidence[0].toUpperCase() + draft.confidence.slice(1)} confidence
              </p>
              <p className="text-xs text-text-muted">Read by Amazon Nova</p>
            </>
          )}
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
        {field(
          "item",
          "Item",
          <input id={`${id}-item`} className={input} value={draft.itemLabel} onChange={(e) => set({ itemLabel: e.target.value })} />,
        )}
        {field(
          "qty",
          "Quantity",
          <input
            id={`${id}-qty`}
            type="number"
            min={1}
            max={500}
            className={`${input} tabular-nums`}
            value={draft.quantity ?? ""}
            onChange={(e) => set({ quantity: e.target.value === "" ? null : e.target.valueAsNumber })}
          />,
        )}
      </div>
      {field(
        "for",
        "Target (for whom)",
        <input id={`${id}-for`} className={input} value={draft.forWhom ?? ""} onChange={(e) => set({ forWhom: e.target.value || null })} />,
      )}
      {field(
        "deadline",
        "Deadline (IST)",
        <input
          id={`${id}-deadline`}
          type="datetime-local"
          className={`${input} tabular-nums`}
          value={(draft.deadline ?? "").slice(0, 16)}
          onChange={(e) => e.target.value && set({ deadline: `${e.target.value}:00+05:30` })}
        />,
        remaining(draft.deadline),
      )}
    </article>
  );
}

import { Sparkles } from "lucide-react";
import type { Confidence, DraftNeed } from "@/lib/api";

type Props = { id: string; draft: DraftNeed; onChange: (next: DraftNeed) => void; manual?: boolean };

const DOT: Record<Confidence, string> = {
  high: "bg-success",
  medium: "bg-warning-text",
  low: "bg-danger",
};

const input = "h-11 w-full rounded-lg border border-border-strong bg-surface px-3";

export default function DraftCard({ id, draft, onChange, manual }: Props) {
  const set = (p: Partial<DraftNeed>) => onChange({ ...draft, ...p });
  const field = (name: string, label: string, el: React.ReactNode) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-${name}`} className="text-sm text-text-muted">
        {label}
      </label>
      {el}
    </div>
  );
  return (
    <article className="card flex flex-col gap-3 p-4">
      {!manual && (
      <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
        <span className="inline-flex items-center gap-1 rounded-full border border-border-strong px-2 py-0.5">
          <Sparkles size={14} aria-hidden="true" />
          Read by Amazon Nova
        </span>
        <span className="ml-auto inline-flex items-center gap-2">
          <span className={`inline-block h-3 w-3 rounded-full ${DOT[draft.confidence]}`} aria-hidden="true" />
          {draft.confidence[0].toUpperCase() + draft.confidence.slice(1)} confidence
        </span>
      </p>
      )}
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
      {field(
        "for",
        "For whom",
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
      )}
    </article>
  );
}

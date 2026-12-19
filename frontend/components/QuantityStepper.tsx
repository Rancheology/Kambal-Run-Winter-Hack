import { Minus, Plus } from "lucide-react";
import { plural } from "@/lib/format";

type Props = {
  id: string; // unique per card, for the label
  value: number;
  max: number;
  onChange: (n: number) => void;
  label: string; // item label, for the Claim button's accessible name
  onClaim: () => void;
  busy: boolean;
};

const btn =
  "flex h-11 w-11 items-center justify-center rounded-xl border border-border-strong bg-surface disabled:opacity-40";

export default function QuantityStepper({ id, value, max, onChange, label, onClaim, busy }: Props) {
  const clamp = (n: number) => onChange(Math.min(max, Math.max(1, Number.isNaN(n) ? 1 : n)));
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm text-text-muted">
        Quantity
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} aria-label="Fewer" disabled={value <= 1} onClick={() => clamp(value - 1)}>
          <Minus size={18} aria-hidden="true" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          value={value}
          onChange={(e) => clamp(e.target.valueAsNumber)}
          className="tabular-nums h-11 w-20 rounded-xl border border-border-strong bg-surface text-center"
        />
        <button type="button" className={btn} aria-label="More" disabled={value >= max} onClick={() => clamp(value + 1)}>
          <Plus size={18} aria-hidden="true" />
        </button>
        <span className="tabular-nums text-sm text-text-muted">of {max.toLocaleString("en-IN")} left</span>
      </div>
      <button
        type="button"
        onClick={onClaim}
        disabled={busy || max < 1}
        aria-label={`Claim ${plural(value, label)}`}
        className="h-12 w-full rounded-xl bg-primary font-semibold text-on-primary disabled:opacity-50"
      >
        Claim {value}
      </button>
    </div>
  );
}

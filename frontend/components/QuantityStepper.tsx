import { ArrowRight, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { plural } from "@/lib/format";

type Props = {
  id: string; // unique per card, for the label
  value: number;
  max: number;
  onChange: (n: number) => void;
  label: string; // item label, for the Claim button's accessible name
  onClaim: () => void;
  busy: boolean;
  inline?: boolean; // one row: stepper, outlined Claim, then children (used on /uncovered)
  children?: ReactNode;
};

const btn =
  "press flex h-11 w-11 items-center justify-center rounded-xl border border-border-strong bg-bg disabled:opacity-40";

export default function QuantityStepper({ id, value, max, onChange, label, onClaim, busy, inline, children }: Props) {
  const clamp = (n: number) => onChange(Math.min(max, Math.max(1, Number.isNaN(n) ? 1 : n)));
  const claimTxt = `Claim ${plural(value, label)}`;
  return (
    <div className={`flex gap-3 ${inline ? "flex-row flex-wrap items-center" : "flex-col"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className={inline ? "sr-only" : "text-sm text-text-muted"}>
          {inline ? "Quantity" : "How many can you bring?"}
        </label>
        <div className="flex items-center gap-2">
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
            className="tabular-nums h-11 w-16 rounded-xl border border-border-strong bg-bg text-center"
          />
          <button type="button" className={btn} aria-label="More" disabled={value >= max} onClick={() => clamp(value + 1)}>
            <Plus size={18} aria-hidden="true" />
          </button>
          <span className="tabular-nums text-sm text-text-muted">of {max.toLocaleString("en-IN")} left</span>
        </div>
      </div>
      <button
        type="button"
        onClick={onClaim}
        disabled={busy || max < 1}
        aria-busy={busy}
        aria-label={claimTxt}
        className={
          inline
            ? "press h-11 rounded-xl border border-border-strong px-4 font-semibold capitalize disabled:opacity-50"
            : "press flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold capitalize text-on-primary shadow-[0_0_18px_rgba(242,163,58,0.25)] disabled:opacity-50"
        }
      >
        {claimTxt}
        {!inline && <ArrowRight size={18} aria-hidden="true" />}
      </button>
      {children}
    </div>
  );
}

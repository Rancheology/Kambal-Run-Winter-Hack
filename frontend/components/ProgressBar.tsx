type Props = { delivered: number; pending: number; remaining: number };

export default function ProgressBar({ delivered, pending, remaining }: Props) {
  const total = delivered + pending + remaining || 1;
  const pct = (n: number) => `${(n / total) * 100}%`;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full border border-border-strong bg-remaining" aria-hidden="true">
        <div className="bg-success" style={{ width: pct(delivered) }} />
        <div className="stripes bg-primary" style={{ width: pct(pending) }} />
      </div>
      <p className="tabular-nums mt-1 text-sm text-text-muted">
        {delivered} delivered · {pending} on the way · {remaining} left
      </p>
    </div>
  );
}

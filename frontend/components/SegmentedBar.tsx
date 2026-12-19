export default function SegmentedBar({ delivered, pending, remaining }: { delivered: number; pending: number; remaining: number }) {
  const total = delivered + pending + remaining || 1;
  const seg = (n: number, c: string) => <div className={c} style={{ width: `${(n / total) * 100}%` }} />;
  return (
    <div
      role="img"
      aria-label={`${delivered} delivered, ${pending} on the way, ${remaining} still needed`}
      className="flex h-3 w-full overflow-hidden rounded-full bg-surface ring-1 ring-border-strong"
    >
      {seg(delivered, "bg-seg-delivered")}
      {seg(pending, "bg-seg-way")}
      {seg(remaining, "bg-seg-needed")}
    </div>
  );
}

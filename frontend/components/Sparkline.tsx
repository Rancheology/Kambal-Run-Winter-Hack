// Tiny trend line; colour comes from the parent's text-* class. Decorative, the number beside it is the data.
export default function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  const pts = values.map((v, i): [number, number] => [(i / (values.length - 1)) * 60, span ? 26 - ((v - min) / span) * 24 : 14]);
  const last = pts[pts.length - 1];
  return (
    <svg viewBox="0 0 64 28" aria-hidden="true" className={className} fill="none">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2.5" fill="currentColor" />
    </svg>
  );
}

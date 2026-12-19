// Folded blanket under a crescent moon. No people.
export default function HeroArt() {
  return (
    <svg viewBox="0 0 320 240" fill="none" aria-hidden="true" className="h-auto w-full max-w-sm">
      <path d="M232 28a46 46 0 1 0 38 74 38 38 0 0 1-38-74Z" fill="#fbbf24" />
      <circle cx="60" cy="40" r="2" fill="#94a3b8" />
      <circle cx="120" cy="24" r="1.5" fill="#94a3b8" />
      <circle cx="170" cy="62" r="2" fill="#94a3b8" />
      <circle cx="290" cy="150" r="1.5" fill="#94a3b8" />
      <rect x="40" y="130" width="240" height="84" rx="14" fill="#1e293b" stroke="#334155" strokeWidth="2" />
      <rect x="40" y="130" width="240" height="28" rx="14" fill="var(--primary)" />
      <path d="M40 158h240M40 186h240" stroke="#0b1a30" strokeWidth="2" strokeOpacity=".5" />
      <path d="M226 130v84" stroke="#0b1a30" strokeWidth="2" strokeOpacity=".5" />
      <path d="M268 214v14M244 214v14M52 214v14M76 214v14" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

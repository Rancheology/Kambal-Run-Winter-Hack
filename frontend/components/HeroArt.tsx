// Night scene: lit house, tent, crescent moon, stars. No people.
export default function HeroArt() {
  return (
    <svg viewBox="0 0 420 300" fill="none" aria-hidden="true" className="h-auto w-full max-w-md">
      <defs>
        <radialGradient id="hero-glow" cx="50%" cy="60%" r="60%">
          <stop offset="0" stopColor="#f2a33a" stopOpacity=".28" />
          <stop offset="1" stopColor="#f2a33a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M40 90c0-40 40-60 90-52 40-30 110-28 140 4 50-8 100 20 100 70v90c0 30-24 50-54 50H96c-34 0-56-22-56-52Z" fill="#12233f" stroke="#334155" />
      <ellipse cx="275" cy="195" rx="135" ry="90" fill="url(#hero-glow)" />
      <path d="M92 58a24 24 0 1 0 20 38 19 19 0 0 1-20-38Z" fill="#fbbf24" />
      {[[150, 50], [190, 80], [240, 52], [330, 70], [370, 110], [60, 130]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="1.8" fill="#e2e8f0" />
      ))}
      <path d="M26 246h368" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
      <path d="M190 140 278 88l88 52v8H190Z" fill="#1c3050" stroke="#475569" />
      <rect x="200" y="148" width="156" height="98" fill="#243a63" />
      <rect x="214" y="166" width="34" height="30" rx="3" fill="#fbbf24" />
      <rect x="308" y="166" width="34" height="30" rx="3" fill="#fbbf24" />
      <rect x="262" y="180" width="32" height="66" rx="3" fill="#f2a33a" />
      <path d="M231 166v30M214 181h34M325 166v30M308 181h34" stroke="#243a63" strokeWidth="2" />
      <path d="M40 246 100 160l60 86Z" fill="#2c4a78" stroke="#475569" />
      <path d="M100 160v86M100 190l-20 56h40Z" stroke="#12233f" strokeWidth="2" fill="#f2a33a" fillOpacity=".35" />
    </svg>
  );
}

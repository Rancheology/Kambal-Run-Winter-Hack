import Link from "next/link";

const links = [
  { href: "/v", label: "I want to help" },
  { href: "/coordinator", label: "Coordinator" },
  { href: "/uncovered", label: "Uncovered tonight" },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-semibold">Share a night shelter&apos;s winter request</h1>
      <p>
        Kambal Run turns a shelter&apos;s blanket request into pieces that volunteers claim, so each
        blanket has exactly one person bringing it.
      </p>
      <nav className="flex flex-col gap-3">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex min-h-14 items-center justify-center rounded-xl bg-primary px-4 text-lg font-semibold text-on-primary"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <p className="text-sm text-text-muted">Shelters in this demo are simulated.</p>
    </div>
  );
}

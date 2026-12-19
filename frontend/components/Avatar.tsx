// Initials circle. No photos of people anywhere.
export default function Avatar({ name, className = "size-9" }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full border border-border bg-bg text-sm font-semibold text-primary ${className}`}>
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

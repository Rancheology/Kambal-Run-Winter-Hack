import type { LucideIcon } from "lucide-react";

export default function IconTile({ icon: Icon, className = "text-primary bg-primary/10 border-primary/30" }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl border ${className}`}>
      <Icon size={22} aria-hidden="true" />
    </span>
  );
}

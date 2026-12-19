import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { MouseEventHandler } from "react";

type Props = { icon: LucideIcon; text: string; actionLabel: string; actionHref: string; onAction?: MouseEventHandler<HTMLAnchorElement> };

export default function EmptyState({ icon: Icon, text, actionLabel, actionHref, onAction }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface p-6 text-center">
      <Icon size={40} strokeWidth={1.5} className="text-text-muted" aria-hidden="true" />
      <p>{text}</p>
      <Link
        href={actionHref}
        onClick={onAction}
        className="flex min-h-11 items-center rounded-lg bg-primary px-4 font-semibold text-on-primary"
      >
        {actionLabel}
      </Link>
    </div>
  );
}

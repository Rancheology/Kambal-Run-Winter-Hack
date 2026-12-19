import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { MouseEventHandler } from "react";

type Props = { icon: LucideIcon; text: string; actionLabel: string; actionHref: string; onAction?: MouseEventHandler<HTMLAnchorElement> };

export default function EmptyState({ icon: Icon, text, actionLabel, actionHref, onAction }: Props) {
  return (
    <div className="card col-span-full flex flex-col items-center gap-3 p-8 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-primary/15">
        <Icon size={32} strokeWidth={1.5} className="text-primary" aria-hidden="true" />
      </span>
      <p className="max-w-[32ch] text-lg">{text}</p>
      <Link
        prefetch={false}
        href={actionHref}
        onClick={onAction}
        className="press flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-on-primary"
      >
        {actionLabel}
      </Link>
    </div>
  );
}

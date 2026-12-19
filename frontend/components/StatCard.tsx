import type { LucideIcon } from "lucide-react";

export default function StatCard({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number | null }) {
  return (
    <div className="card p-4">
      <Icon size={20} aria-hidden="true" className="text-text-muted" />
      <p className="mt-2 text-3xl font-bold tabular-nums">{value === null ? "—" : value.toLocaleString("en-IN")}</p>
      <p className="text-sm text-text-muted">{label}</p>
    </div>
  );
}

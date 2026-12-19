import { AlertTriangle, Shirt, Users } from "lucide-react";
import type { Need } from "@/lib/api";
import { plural } from "@/lib/format";
import { ago, firstName, latestClaims, onTimePct, recentNeeds, shelterShort, volunteersTonight } from "@/lib/tonight";
import { hindiFor } from "./NeedCard";
import Avatar from "./Avatar";

const tones = {
  green: "border-success text-success",
  blue: "border-sky-400 text-sky-400",
  red: "border-danger text-danger",
  amber: "border-warning-text text-warning-text",
};

function Pill({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`shrink-0 self-start rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

const urgent = (n: Need) => n.remaining > 0 && Date.parse(n.deadline) - Date.now() < 3600_000;

export default function ActivityFeed({ needs }: { needs: Need[] }) {
  const claims = latestClaims(needs);
  // new requests from the last hour sit in the feed by time, next to the claims
  const items = [
    ...claims.map((c) => ({ at: c.claimedAt ?? "", c, n: undefined })),
    ...recentNeeds(needs).slice(0, 2).map((n) => ({ at: n.createdAt, c: undefined, n })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const vols = volunteersTonight(needs);
  const pct = onTimePct(needs);
  return (
    <section aria-labelledby="feed-h" className="flex flex-col gap-3">
      <h2 id="feed-h" className="text-xl font-semibold">Live Activity &amp; Impact Feed</h2>
      <div className="card p-4">
        <h3 className="text-sm font-semibold">Recent Deliveries &amp; Claims</h3>
        {items.length === 0 ? (
          <p className="mt-2 text-sm text-text-muted">No claims yet tonight.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-4">
            {items.map(({ c, n }) =>
              c ? (
                <li key={c.claimId} data-testid="feed-item" className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm">
                  <Avatar name={firstName(c.volunteerName)} />
                  <div className="min-w-[11rem] flex-1">
                    <p>
                      <b>{firstName(c.volunteerName) || "A volunteer"}</b>{" "}
                      {c.status === "DELIVERED"
                        ? `delivered ${plural(Number(c.qty) || 0, c.itemLabel)} to ${shelterShort(c.shelterName)}`
                        : c.status === "LAPSED"
                          ? `did not deliver ${plural(Number(c.qty) || 0, c.itemLabel)} for ${shelterShort(c.shelterName)}`
                          : `is en route with ${plural(Number(c.qty) || 0, c.itemLabel)} to ${shelterShort(c.shelterName)}`}
                    </p>
                    <p className="text-xs text-text-muted">{ago(c.status === "DELIVERED" ? (c.deliveredAt ?? c.claimedAt) : c.claimedAt)}</p>
                  </div>
                  {c.status === "DELIVERED" ? <Pill tone="green">✓ Delivered</Pill> : c.status === "LAPSED" ? <Pill tone="amber">Lapsed • Reopened automatically</Pill> : <Pill tone="blue">En route</Pill>}
                </li>
              ) : n ? (
                <li key={n.needId} data-testid="feed-request" className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm">
                  <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-primary">
                    <Shirt size={16} />
                  </span>
                  <div className="min-w-[11rem] flex-1">
                    <p>
                      New request: {plural(n.total, n.itemLabel)}{hindiFor(n.item) && <span lang="hi"> ({hindiFor(n.item)})</span>} added for {shelterShort(n.shelterName)}
                    </p>
                    <p className="text-xs text-text-muted">{ago(n.createdAt)}</p>
                  </div>
                  {urgent(n) ? <Pill tone="red"><AlertTriangle size={11} aria-hidden="true" className="mr-1 inline" />Urgent</Pill> : <Pill tone="blue">New</Pill>}
                </li>
              ) : null,
            )}
          </ul>
        )}
        <p className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-xs text-text-muted">
          <Users size={14} aria-hidden="true" />
          {plural(vols, "Volunteers")} active tonight • {pct === null ? "—" : `${pct}%`} of claims delivered on time
        </p>
      </div>
    </section>
  );
}

"use client";
import type { Need } from "@/lib/api";
import ActivityFeed from "./ActivityFeed";
import ShelterBoard from "./ShelterBoard";
import TonightStats from "./TonightStats";

// Stat cards, shelter board and activity feed: shared by home (below the hero) and /tonight.
export default function TonightDashboard({ needs, error }: { needs: Need[] | null; error: boolean }) {
  return (
    <>
      <TonightStats needs={needs} error={error} />
      {needs && (
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-start">
          <ShelterBoard needs={needs} />
          <ActivityFeed needs={needs} />
        </div>
      )}
      {error && needs ? <p role="status" className="text-sm text-text-muted">Couldn&apos;t refresh. Showing the last numbers.</p> : null}
    </>
  );
}

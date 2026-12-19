"use client";
import TonightDashboard from "@/components/TonightDashboard";
import { useNeeds } from "@/lib/tonight";

export default function Tonight() {
  const { data, error } = useNeeds();
  return (
    <div className="wide flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold">Tonight</h1>
        <p className="text-text-muted">Live across Delhi NCR</p>
      </div>
      <TonightDashboard needs={data} error={!!error} />
    </div>
  );
}

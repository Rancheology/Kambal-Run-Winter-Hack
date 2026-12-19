import { MapPin } from "lucide-react";
import { plural } from "@/lib/format";
import { PLACES } from "@/lib/places";

export type MapRow = { area: string; remaining: number; deadline: string; itemLabel: string };

// World-pixel window of W x H at zoom z, built from OSM raster tiles so the pins project exactly (an embed iframe re-fits its own zoom and drifts).
const T = 256, W = 768, H = 576;
const world = (lat: number, lon: number, z: number) => {
  const n = T * 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n];
};
const tone = { red: "text-danger", amber: "text-primary", green: "text-success" };
const minsTo = (iso: string) => Math.floor((Date.parse(iso) - Date.now()) / 60000); // re-evaluated on every poll render
const left = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

// shortcut: plain OSM tiles, no map library; pins stay put if tiles are blocked or offline.
export default function MapCard({ title, rows }: { title: string; rows: MapRow[] }) {
  const areas = [...new Set(rows.map((r) => r.area))].filter((a) => PLACES[a]);
  const pins = areas
    .map((area) => {
      const mine = rows.filter((r) => r.area === area && r.remaining > 0);
      const n = mine.reduce((a, r) => a + r.remaining, 0);
      const first = mine.map((r) => r.deadline).sort()[0];
      const mins = first ? minsTo(first) : 0;
      const labels = [...new Set(mine.map((r) => r.itemLabel))];
      const text = !n ? "Covered" : `${plural(n, labels.length === 1 ? labels[0] : "Items")} • ${mins < 0 ? "past deadline" : `${left(mins)} left`}`;
      return { area, lat: PLACES[area][0], lon: PLACES[area][1], text, c: tone[!n ? "green" : mins < 60 ? "red" : "amber"] };
    })
    .sort((a, b) => b.lat - a.lat);
  const pts = (z: number) => pins.map((p) => world(p.lat, p.lon, z));
  const ext = (z: number) => {
    const xs = pts(z).map((q) => q[0]), ys = pts(z).map((q) => q[1]);
    return pins.length ? [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), (Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2] : [0, 0, ...world(28.61, 77.23, z)];
  };
  const z = [13, 12, 11, 10, 9].find((k) => ext(k)[0] * 1.7 <= W && ext(k)[1] * 1.7 <= H) ?? 8;
  const [, , cx, cy] = ext(z);
  const [x0, y0] = [cx - W / 2, cy - H / 2];
  const tiles: [number, number][] = [];
  for (let ty = Math.floor(y0 / T); ty <= Math.floor((y0 + H) / T); ty++)
    for (let tx = Math.floor(x0 / T); tx <= Math.floor((x0 + W) / T); tx++) if (ty >= 0 && ty < 2 ** z) tiles.push([tx, ty]);
  return (
    <section className="card flex flex-col gap-3 p-4">
      <h2 className="font-semibold">{title}</h2>
      <div role="group" aria-label="Map of shelters" className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-bg">
        <div aria-hidden="true" className="absolute inset-0" style={{ filter: "invert(0.92) hue-rotate(180deg) brightness(0.75) contrast(1.15) saturate(0.6)" }}>
          {tiles.map(([tx, ty]) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={`${tx}/${ty}`} alt="" loading="lazy" src={`https://tile.openstreetmap.org/${z}/${((tx % 2 ** z) + 2 ** z) % 2 ** z}/${ty}.png`} className="absolute max-w-none" style={{ left: `${((tx * T - x0) / W) * 100}%`, top: `${((ty * T - y0) / H) * 100}%`, width: `${(T / W) * 100}%` }} />
          ))}
        </div>
        {pins.map((p, i) => (
          <div key={p.area} className="absolute" style={{ left: `${((world(p.lat, p.lon, z)[0] - x0) / W) * 100}%`, top: `${((world(p.lat, p.lon, z)[1] - y0) / H) * 100}%` }}>
            <MapPin size={26} fill="currentColor" aria-hidden="true" className={`absolute -translate-x-1/2 -translate-y-full ${p.c}`} />
            <p className={`absolute top-0 w-max max-w-[8.5rem] -translate-y-[130%] rounded-md border border-border bg-bg px-1.5 py-0.5 text-[11px] leading-tight ${i % 2 ? "left-3" : "right-3"}`}>
              <b className="block text-text">{p.area}</b>
              <span className={p.c}>{p.text}</span>
            </p>
          </div>
        ))}
      </div>
      <p className="text-xs text-text-muted">Approximate locations of simulated shelters. ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
          OpenStreetMap contributors
        </a>
        .
      </p>
    </section>
  );
}

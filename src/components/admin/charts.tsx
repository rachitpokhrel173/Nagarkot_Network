"use client";
import Link from "next/link";
import { useId, useState } from "react";

// Dependency-free charts for the newsroom dashboard. One series per chart (blue, validated on the
// white surface), thin marks with 4px rounded data-ends, hairline grid, hover/focus tooltips, and a
// table view so no value depends on hovering.

const SERIES = "#257de0";
const SERIES_HOVER = "#1b64be";
const GRID = "#e7e7e7";

export type Point = { label: string; value: number; detail?: string };

const compact = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M` : n >= 10_000 ? `${Math.round(n / 1000)}K` : n.toLocaleString("en-IN");

/** Rounds the axis max up to a clean number and returns 4 ticks. */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  return [0, step, step * 2, step * 3, step * 4];
}

function TableView({ data, valueLabel, labelHeader }: { data: Point[]; valueLabel: string; labelHeader: string }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer select-none text-xs font-semibold text-muted hover:text-ink">Show as table</summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-line">
        <table className="table">
          <thead>
            <tr><th>{labelHeader}</th><th className="text-right">{valueLabel}</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td>{d.label}{d.detail ? <span className="ml-2 text-muted">{d.detail}</span> : null}</td>
                <td className="text-right tabular-nums">{d.value.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Vertical columns over time (e.g. views per day). */
export function ColumnChart({ data, valueLabel, height = 220, labelHeader = "Date" }: { data: Point[]; valueLabel: string; height?: number; labelHeader?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  if (!data.length) return <p className="py-10 text-center text-sm text-muted">No data for this period yet.</p>;
  const ticks = niceTicks(Math.max(...data.map((d) => d.value)));
  const top = ticks[ticks.length - 1];
  const every = Math.ceil(data.length / 8); // x labels: at most ~8
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <figure>
      <div className="relative flex" style={{ height }}>
        {/* y axis */}
        <div className="relative w-10 shrink-0 text-[11px] tabular-nums text-muted">
          {ticks.map((t) => (
            <span key={t} className="absolute right-2 -translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>{compact(t)}</span>
          ))}
        </div>
        <div className="relative flex-1" role="img" aria-label={`${valueLabel}: ${data.length} points, total ${total.toLocaleString("en-IN")}`}>
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 h-px" style={{ bottom: `${(t / top) * 100}%`, background: GRID }} />
          ))}
          <div className="absolute inset-0 flex items-end" style={{ gap: data.length > 45 ? 1 : 2 }}>
            {data.map((d, i) => (
              <button
                key={d.label}
                type="button"
                className="group relative flex h-full flex-1 items-end justify-center outline-none"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                onFocus={() => setActive(i)}
                onBlur={() => setActive((a) => (a === i ? null : a))}
                aria-describedby={active === i ? `${id}-tip` : undefined}
                aria-label={`${d.label}: ${d.value.toLocaleString("en-IN")} ${valueLabel}`}
              >
                <span
                  className="block w-full rounded-t-[4px] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ink"
                  style={{ maxWidth: 24, height: d.value ? `max(2px, ${(d.value / top) * 100}%)` : 0, background: active === i ? SERIES_HOVER : SERIES }}
                />
              </button>
            ))}
          </div>
          {active !== null && (
            <div
              id={`${id}-tip`}
              role="tooltip"
              className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg"
              style={{ left: `${((active + 0.5) / data.length) * 100}%`, bottom: `calc(${Math.min(100, (data[active].value / top) * 100)}% + 8px)`, maxWidth: 220 }}
            >
              <div className="text-sm font-bold tabular-nums text-ink">{data[active].value.toLocaleString("en-IN")}</div>
              <div className="flex items-center gap-1.5 text-muted">
                <span className="inline-block h-0.5 w-3 rounded" style={{ background: SERIES }} />
                {valueLabel} · {data[active].label}
              </div>
              {data[active].detail && <div className="mt-0.5 text-muted">{data[active].detail}</div>}
            </div>
          )}
        </div>
      </div>
      <div className="ml-10 mt-1.5 flex text-[11px] text-muted">
        {data.map((d, i) => (
          <span key={d.label} className="flex-1 truncate text-center">{i % every === 0 ? d.label : ""}</span>
        ))}
      </div>
      <TableView data={data} valueLabel={valueLabel} labelHeader={labelHeader} />
    </figure>
  );
}

/** Horizontal bars for rankings (categories, authors). Value printed at the tip. */
export function BarList({ data, valueLabel, labelHeader = "Name", limit = 10 }: { data: Point[]; valueLabel: string; labelHeader?: string; limit?: number }) {
  const [active, setActive] = useState<number | null>(null);
  if (!data.length) return <p className="py-10 text-center text-sm text-muted">No data for this period yet.</p>;
  const rows = data.slice(0, limit);
  const max = Math.max(1, ...rows.map((d) => d.value));
  return (
    <figure>
      <ul className="space-y-2.5" aria-label={valueLabel}>
        {rows.map((d, i) => (
          <li
            key={d.label}
            tabIndex={0}
            className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 rounded outline-none focus-visible:ring-2 focus-visible:ring-ink"
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            title={d.detail ? `${d.label}: ${d.value.toLocaleString("en-IN")} ${valueLabel} · ${d.detail}` : undefined}
          >
            <span className="truncate text-sm text-ink">{d.label}</span>
            <span className="flex items-center gap-2">
              <span
                className="block h-3.5 rounded-r-[4px] transition-colors"
                style={{ width: `${Math.max(0.5, (d.value / max) * 85)}%`, minWidth: d.value ? 2 : 0, background: active === i ? SERIES_HOVER : SERIES }}
              />
              <span className="shrink-0 text-xs font-semibold tabular-nums text-ink">{compact(d.value)}</span>
              {active === i && d.detail && <span className="truncate text-xs text-muted">{d.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
      <TableView data={data} valueLabel={valueLabel} labelHeader={labelHeader} />
    </figure>
  );
}

/** Stat tile: label, value, optional note. */
export function StatTile({ label, value, note, href }: { label: string; value: number | string; note?: React.ReactNode; href?: string }) {
  const body = (
    <>
      <div className="text-xs font-semibold text-muted">{label}</div>
      <div className="mt-1 text-[1.75rem] font-bold leading-none text-ink">{typeof value === "number" ? compact(value) : value}</div>
      {note && <div className="mt-1.5 text-xs text-muted">{note}</div>}
    </>
  );
  return href ? (
    <Link href={href} className="card block p-4 transition hover:border-ink/30">{body}</Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}

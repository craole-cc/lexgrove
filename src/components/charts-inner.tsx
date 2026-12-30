"use client";

/**
 * Lightweight SVG/div charts (no chart library) — keeps the bundle and the
 * production-build memory footprint small, per ARCHITECTURE.md.
 */

export function ActivityChart({
  data,
}: {
  data: { day: string; minutes: number; cards: number }[];
}) {
  const max = Math.max(
    1,
    ...data.map((d) => Math.max(d.minutes, d.cards * 0.3)),
  );
  const peak = data.reduce(
    (m, d) => (d.minutes > m.minutes ? d : m),
    data[0] ?? { day: "", minutes: 0, cards: 0 },
  );
  return (
    <div>
      <div
        className="flex h-48 items-end gap-[3px]"
        role="img"
        aria-label={`Study activity over the last ${data.length} days. Busiest day ${peak.day} with ${peak.minutes} minutes. ${data.reduce((s, d) => s + d.cards, 0)} cards reviewed in total.`}
      >
        {data.map((d) => (
          <div
            key={d.day + d.minutes + d.cards}
            className="group relative flex flex-1 flex-col items-center justify-end"
            title={`${d.day}: ${d.minutes} min, ${d.cards} cards`}
          >
            <div
              className="flex w-full flex-col justify-end gap-px"
              style={{ height: 160 }}
            >
              <div
                className="w-full rounded-t-sm bg-primary transition-all group-hover:brightness-125"
                style={{
                  height: `${Math.max(d.minutes > 0 ? 4 : 0, (d.minutes / max) * 100)}%`,
                }}
                aria-hidden
              />
              <div
                className="w-full rounded-t-sm bg-accent/50"
                style={{
                  height: `${Math.max(d.cards > 0 ? 3 : 0, ((d.cards * 0.3) / max) * 100)}%`,
                }}
                aria-hidden
              />
            </div>
          </div>
        ))}
      </div>
      <div
        className="mt-1.5 flex justify-between text-[11px] text-muted-foreground"
        aria-hidden
      >
        <span>{data[0]?.day}</span>
        <span>{data[Math.floor(data.length / 2)]?.day}</span>
        <span>{data[data.length - 1]?.day}</span>
      </div>
      <p className="mt-2 flex gap-4 text-xs text-muted-foreground">
        <span>
          <span
            aria-hidden
            className="mr-1 inline-block size-2.5 rounded-sm bg-primary"
          />
          Study minutes
        </span>
        <span>
          <span
            aria-hidden
            className="mr-1 inline-block size-2.5 rounded-sm bg-accent/60"
          />
          Cards (scaled)
        </span>
      </p>
      <table className="sr-only">
        <caption>Daily study minutes and cards</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Minutes</th>
            <th scope="col">Cards</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th scope="row">{d.day}</th>
              <td>{d.minutes}</td>
              <td>{d.cards}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const COLORS = ["#a8a29e", "#f59e0b", "#0f766e", "#c2410c"];

export function MasteryChart({
  data,
}: {
  data: { name: string; value: number }[];
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 52;
  const circumference = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div
      className="flex items-center justify-center"
      role="img"
      aria-label={`Mastery distribution: ${data.map((d) => `${d.name} ${d.value}`).join(", ")}`}
    >
      <svg viewBox="0 0 140 140" className="h-44 w-44 -rotate-90" aria-hidden>
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke="var(--muted)"
          strokeWidth="22"
        />
        {total > 0 &&
          data.map((d, i) => {
            const frac = d.value / total;
            const dash = frac * circumference;
            const el = (
              <circle
                key={d.name}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={COLORS[i % COLORS.length]}
                strokeWidth="22"
                strokeDasharray={`${Math.max(0, dash - 3)} ${circumference - Math.max(0, dash - 3)}`}
                strokeDashoffset={-offset}
              />
            );
            offset += dash;
            return el;
          })}
      </svg>
      <div className="sr-only">
        <ul>
          {data.map((d) => (
            <li key={d.name}>
              {d.name}: {d.value}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

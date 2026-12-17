'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

type Day = { date: string; totalTokens: string };

export function ActivityHistory({
  username,
  days,
  timezone,
  total,
}: { username: string; days: Day[]; timezone: string; total: string }) {
  const t = useTranslations('studio');
  const locale = useLocale();
  const [cells, setCells] = useState<Day[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const year = days.at(-1)?.date.slice(0, 4) ?? '';
  const start = Date.UTC(Number(year), 0, 1);
  const byDate = new Map((cells ?? []).map((day) => [day.date, BigInt(day.totalTokens)]));
  const length = (Date.UTC(Number(year) + 1, 0, 1) - start) / 86400000;
  const dates = Array.from({ length }, (_, i) =>
    new Date(start + i * 86400000).toISOString().slice(0, 10),
  );
  const fmt = (amount: bigint) => amount.toLocaleString(locale);
  async function load() {
    try {
      setUnavailable(false);
      const response = await fetch(`/api/u/${encodeURIComponent(username)}/heatmap?year=${year}`);
      if (!response.ok) throw new Error('unavailable');
      const data = await response.json();
      setCells(data.cells);
    } catch {
      setUnavailable(true);
    }
  }
  return (
    <details
      className="history"
      onToggle={(e) => {
        if (e.currentTarget.open && !cells) void load();
      }}
    >
      <summary>{t('detail')}</summary>
      <div className="split">
        <div>
          <p className="eyebrow">{t('week')}</p>
          <h2>{total} tokens</h2>
          <p className="help">{t('estimate', { zone: timezone })}</p>
          <dl>
            {days.map((day) => (
              <div key={day.date} className="fact">
                <dt>
                  <time>{day.date}</time>
                </dt>
                <dd>{fmt(BigInt(day.totalTokens))}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2>{year}</h2>
          {unavailable ? (
            <button type="button" className="link" onClick={load}>
              {t('retry')}
            </button>
          ) : cells ? (
            <div className="heatmap" aria-label={year}>
              {dates.map((date, index) => {
                const tokens = byDate.get(date) ?? 0n;
                const label = `${date} · ${fmt(tokens)} tokens`;
                return (
                  <span
                    role="img"
                    key={date}
                    title={label}
                    aria-label={label}
                    style={
                      index === 0
                        ? { gridRowStart: ((new Date(start).getUTCDay() + 6) % 7) + 1 }
                        : undefined
                    }
                    data-level={
                      tokens === 0n
                        ? 0
                        : tokens < 50000n
                          ? 1
                          : tokens < 250000n
                            ? 2
                            : tokens < 1000000n
                              ? 3
                              : 4
                    }
                  />
                );
              })}
            </div>
          ) : (
            <output className="help">…</output>
          )}
        </div>
      </div>
    </details>
  );
}

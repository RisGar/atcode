/// <reference path="../worker-configuration.d.ts" />

import { LANGUAGE_COLOURS } from "./language-colors";

const COLLECTION = "org.rishab.atcode.dailySummary";
const MAX_PAGES = 45;
const CACHE_SECONDS = 300;

interface AtprotoIdentity {
  did?: string;
  pds?: string;
}

interface DailySummaryEntry {
  lang?: string;
  durationSeconds?: number;
}

interface DailySummary {
  day?: string;
  entries?: DailySummaryEntry[];
}

interface ListRecordsResponse {
  records?: { value?: DailySummary }[];
  cursor?: string;
}

interface Stats {
  totalSeconds: number;
  activeDays: number;
  entries: number;
  lastDay: string;
  languages: [string, number][];
}

export default {
  async fetch(request: Request, _env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }

    const url = new URL(request.url);
    const handle = (url.searchParams.get("handle") || "").trim();
    if (!handle) {
      return new Response(renderErrorSvg("missing handle parameter"), {
        status: 400,
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    }

    const cache = caches.default;
    const cacheKey = new Request(url.toString(), { method: "GET" });
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    try {
      const identity = await resolveHandle(handle);
      if (!identity.did || !identity.pds) {
        throw new Error("Could not resolve handle to a DID and PDS");
      }

      const summaries = await listSummaries(identity.did, identity.pds);
      const response = new Response(renderSvg(summaries), {
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "cache-control": `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=600`,
        },
      });

      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    } catch (error) {
      console.error(error);
      return new Response(renderErrorSvg("atcode stats are temporarily unavailable"), {
        status: 200,
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    }
  },
} satisfies ExportedHandler<Env>;

async function resolveHandle(handle: string): Promise<AtprotoIdentity> {
  const url = new URL(
    "https://slingshot.microcosm.blue/xrpc/com.bad-example.identity.resolveMiniDoc",
  );
  url.searchParams.set("identifier", handle);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Handle resolution failed: ${response.status}`);
  }
  return (await response.json()) as AtprotoIdentity;
}

async function listSummaries(did: string, pds: string): Promise<DailySummary[]> {
  const base = pds.replace(/\/+$/, "");
  const summaries: DailySummary[] = [];
  let cursor: string | undefined;
  let pages = 0;

  do {
    const url = new URL(`${base}/xrpc/com.atproto.repo.listRecords`);
    url.searchParams.set("repo", did);
    url.searchParams.set("collection", COLLECTION);
    url.searchParams.set("limit", "100");
    if (cursor) url.searchParams.set("cursor", cursor);

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`PDS listRecords failed: ${response.status}`);
    }

    const data = (await response.json()) as ListRecordsResponse;
    for (const record of data.records ?? []) {
      if (record.value) summaries.push(record.value);
    }

    cursor = data.cursor;
    pages += 1;
  } while (cursor && pages < MAX_PAGES);

  return summaries;
}

function computeStats(summaries: DailySummary[]): Stats {
  let totalSeconds = 0;
  let entries = 0;
  let lastDay = "";
  const days = new Set<string>();
  const languages = new Map<string, number>();

  for (const summary of summaries) {
    const day = typeof summary.day === "string" ? summary.day : "";
    if (day) {
      days.add(day);
      if (day > lastDay) lastDay = day;
    }

    for (const entry of summary.entries ?? []) {
      const seconds = Math.max(0, Number(entry.durationSeconds) || 0);
      totalSeconds += seconds;
      entries += 1;

      const lang = typeof entry.lang === "string" && entry.lang ? entry.lang : "other";
      languages.set(lang, (languages.get(lang) || 0) + seconds);
    }
  }

  return {
    totalSeconds,
    activeDays: days.size,
    entries,
    lastDay,
    languages: [...languages.entries()].sort((a, b) => b[1] - a[1]),
  };
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours.toLocaleString("en-US")}h ${minutes}m`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function truncate(value: string, max = 18): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function languageFill(name: string): string {
  const colour = LANGUAGE_COLOURS[name.toLowerCase()];
  return colour ? ` style="fill:${escapeXml(colour)}"` : "";
}

function renderSvg(summaries: DailySummary[]): string {
  const { totalSeconds, activeDays, entries, lastDay, languages } = computeStats(summaries);
  const TOP_LANGUAGES = 10;
  const topLanguages = languages.slice(0, TOP_LANGUAGES);
  const rest = languages.slice(TOP_LANGUAGES);
  const hasRemaining = rest.length > 0;
  const remainingSeconds = rest.reduce((sum, [, seconds]) => sum + seconds, 0);

  const width = 520;
  const rowsHeight = Math.max(topLanguages.length, 1) * 30;
  const remainingHeight = hasRemaining ? 28 : 0;
  const height = 136 + rowsHeight + remainingHeight;
  const maxSeconds = Math.max(1, ...topLanguages.map(([, seconds]) => seconds));

  const rowSvg = topLanguages
    .map(([name, seconds], index) => {
      const y = 116 + index * 30;
      const barWidth = Math.max(4, (seconds / maxSeconds) * 456);
      const percent = totalSeconds > 0 ? ((seconds / totalSeconds) * 100).toFixed(1) : "0.0";
      return `
  <text x="32" y="${y}" class="lang">${escapeXml(truncate(name))}</text>
  <text x="488" y="${y}" text-anchor="end" class="small">${formatDuration(seconds)} · ${percent}%</text>
  <rect x="32" y="${y + 8}" width="456" height="6" rx="3" class="track"/>
  <rect x="32" y="${y + 8}" width="${barWidth.toFixed(1)}" height="6" rx="3" class="bar"${languageFill(name)}/>`;
    })
    .join("");

  const remainingPercent =
    totalSeconds > 0 ? ((remainingSeconds / totalSeconds) * 100).toFixed(1) : "0.0";
  const remainingSvg = hasRemaining
    ? `\n  <text x="32" y="${116 + rowsHeight}" class="muted small">+ ${rest.length} more languages · ${formatDuration(remainingSeconds)} · ${remainingPercent}%</text>`
    : "";

  const footerLeft = lastDay
    ? `Updated ${lastDay} · atcode.rishab.org`
    : "No summaries yet · atcode.rishab.org";
  const footerY = height - 18;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="atcode languages over all time">
  <style>
    text { font-family: "JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .bg { fill: #ffffff; stroke: #e7e4e7; stroke-opacity: 1; }
    .fg, .lang, .small { fill: #0c090c; }
    .muted { fill: #79697b; }
    .dot { fill: #c6005c; }
    .track { fill: #f3f1f3; }
    .bar { fill: #c6005c; }
    .title { font-size: 18px; font-weight: 700; letter-spacing: -0.2px; }
    .big { font-size: 15px; font-weight: 700; }
    .small { font-size: 11px; }
    .lang { font-size: 12px; font-weight: 600; }
    @media (prefers-color-scheme: dark) {
      .bg { fill: #1d161e; stroke: #ffffff; stroke-opacity: 0.1; }
      .fg, .lang, .small { fill: #fafafa; }
      .muted { fill: #a89ea9; }
      .dot { fill: #a3004c; }
      .track { fill: #2a212c; }
      .bar { fill: #a3004c; }
    }
  </style>

  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" class="bg"/>

  <circle cx="30" cy="30" r="7" class="dot"/>
  <text x="45" y="35" class="fg title">atcode</text>
  <text x="488" y="32" text-anchor="end" class="muted small">LANGUAGES · ALL TIME</text>

  <text x="32" y="76" class="fg big">${formatDuration(totalSeconds)} across ${activeDays.toLocaleString("en-US")} days</text>
  <text x="488" y="76" text-anchor="end" class="muted small">${entries.toLocaleString("en-US")} entries</text>
  ${rowSvg || `<text x="32" y="116" class="muted small">No language data yet</text>`}${remainingSvg}
  <text x="32" y="${footerY}" class="muted small">${escapeXml(footerLeft)}</text>
  <text x="488" y="${footerY}" text-anchor="end" class="muted small">${languages.length} languages</text>
</svg>`;
}

function renderErrorSvg(message: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="100" viewBox="0 0 520 100" role="img" aria-label="atcode stats unavailable">
  <style>
    .bg { fill: #ffffff; stroke: #e7e4e7; }
    .muted { fill: #79697b; }
    text { font-family: "JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    @media (prefers-color-scheme: dark) {
      .bg { fill: #1d161e; stroke: #ffffff; stroke-opacity: 0.1; }
      .muted { fill: #a89ea9; }
    }
  </style>
  <rect x="1" y="1" width="518" height="98" rx="16" class="bg"/>
  <text x="260" y="55" text-anchor="middle" class="muted" font-size="13">${escapeXml(message)}</text>
</svg>`;
}

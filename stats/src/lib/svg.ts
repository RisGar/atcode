import { LANGUAGE_COLOURS } from "../language-colors";
import { formatDuration } from "./format";
import { computeStats } from "./stats";
import type { DailySummary } from "./types";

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

export function renderSvg(summaries: DailySummary[]): string {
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
    text { font-family: sans-serif; }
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

export function renderErrorSvg(message: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="100" viewBox="0 0 520 100" role="img" aria-label="atcode stats unavailable">
  <style>
    .bg { fill: #ffffff; stroke: #e7e4e7; }
    .muted { fill: #79697b; }
    text { font-family: sans-serif; }
    @media (prefers-color-scheme: dark) {
      .bg { fill: #1d161e; stroke: #ffffff; stroke-opacity: 0.1; }
      .muted { fill: #a89ea9; }
    }
  </style>
  <rect x="1" y="1" width="518" height="98" rx="16" class="bg"/>
  <text x="260" y="55" text-anchor="middle" class="muted" font-size="13">${escapeXml(message)}</text>
</svg>`;
}

import type { AtprotoIdentityStrict, DailySummary } from "./types";

export const collection = "org.rishab.atcode.dailySummary";

export async function resolveHandle(handle: string) {
  const res = await fetch(
    `https://slingshot.microcosm.blue/xrpc/com.bad-example.identity.resolveMiniDoc?identifier=${handle}`,
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  return (await res.json()) as AtprotoIdentityStrict;
}

export async function getSummaries(
  did: AtprotoIdentityStrict["did"],
  pds: AtprotoIdentityStrict["pds"],
) {
  const allSummaries: DailySummary[] = [];
  let cursor: string | undefined;

  do {
    const url = new URL(`${pds}/xrpc/com.atproto.repo.listRecords`);
    url.searchParams.set("repo", did);
    url.searchParams.set("collection", collection);
    url.searchParams.set("limit", "100");
    if (cursor) url.searchParams.set("cursor", cursor);

    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const data = await res.json();

    allSummaries.push(...data.records.map((r: { value: DailySummary }) => r.value));
    cursor = data.cursor;
  } while (cursor);

  return allSummaries;
}

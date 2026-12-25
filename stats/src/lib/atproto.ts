import type { AtprotoIdentity, DailySummary, ListRecordsResponse } from "./types";

const COLLECTION = "org.rishab.atcode.dailySummary";
const MAX_PAGES = 45;

export async function resolveHandle(handle: string): Promise<AtprotoIdentity> {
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

export async function listSummaries(did: string, pds: string): Promise<DailySummary[]> {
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

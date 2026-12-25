import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { AtprotoIdentityStrict, DailySummary } from "./types";
import { collection, getSummaries, resolveHandle } from "./atproto";

function summary(day: string): DailySummary {
  return {
    $type: "org.rishab.atcode.dailySummary",
    day,
    totalDurationSeconds: 0,
    entries: [],
    updatedAt: "2024-03-05T00:00:00Z",
  };
}

function callUrl(call: unknown[] | undefined): URL {
  const input = call?.[0];
  if (typeof input !== "string" && !(input instanceof URL)) {
    throw new Error("expected fetch to be called with a string or URL");
  }
  return new URL(input);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    statusText: status === 200 ? "OK" : "Bad Request",
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("resolveHandle", () => {
  it("resolves a handle to an identity", async () => {
    const identity = {
      did: "did:plc:abc",
      handle: "rishab.example",
      pds: "https://pds.example",
      signing_key: "zabc",
    } satisfies AtprotoIdentityStrict;

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(identity));

    await expect(resolveHandle("rishab.example")).resolves.toEqual(identity);
    const url = callUrl(fetchMock.mock.calls[0]);
    expect(url.searchParams.get("identifier")).toBe("rishab.example");
  });

  it("throws on a non-ok response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({}, 400));
    await expect(resolveHandle("nope")).rejects.toThrow("HTTP 400: Bad Request");
  });
});

describe("getSummaries", () => {
  it("pages through listRecords using the cursor", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({
          records: [{ value: summary("2024-03-04") }],
          cursor: "next",
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ records: [{ value: summary("2024-03-05") }] }));

    const out = await getSummaries("did:plc:abc", "https://pds.example");

    expect(out.map((s) => s.day)).toEqual(["2024-03-04", "2024-03-05"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const first = callUrl(fetchMock.mock.calls[0]);
    expect(first.pathname).toBe("/xrpc/com.atproto.repo.listRecords");
    expect(first.searchParams.get("repo")).toBe("did:plc:abc");
    expect(first.searchParams.get("collection")).toBe(collection);
    expect(first.searchParams.get("cursor")).toBeNull();

    const second = callUrl(fetchMock.mock.calls[1]);
    expect(second.searchParams.get("cursor")).toBe("next");
  });

  it("throws on a non-ok response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({}, 400));
    await expect(getSummaries("did:plc:abc", "https://pds.example")).rejects.toThrow(
      "HTTP 400: Bad Request",
    );
  });
});

import { listSummaries, resolveHandle } from "$lib/atproto";
import { renderErrorSvg, renderSvg } from "$lib/svg";

const CACHE_SECONDS = 300;
const SVG_HEADERS = { "content-type": "image/svg+xml; charset=utf-8" };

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
          ...SVG_HEADERS,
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
          ...SVG_HEADERS,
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
          ...SVG_HEADERS,
          "cache-control": "no-store",
        },
      });
    }
  },
} satisfies ExportedHandler<Env>;

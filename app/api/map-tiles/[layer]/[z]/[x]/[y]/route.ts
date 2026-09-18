import { type NextRequest, NextResponse } from "next/server";

import { getServerEnv } from "@/config/env";
import {
  buildTomTomMapTileRequest,
  parseMapTileRequest
} from "@/features/operations/map-tile-server";

const CACHE_CONTROL =
  "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";

export async function GET(
  _request: NextRequest,
  context: {
    params: Promise<{ layer: string; x: string; y: string; z: string }>;
  }
) {
  const tile = parseMapTileRequest(await context.params);

  if (!tile) {
    return new NextResponse(null, { status: 400 });
  }

  const apiKey = getServerEnv().TOMTOM_ROUTING_API_KEY;

  if (!apiKey) {
    return new NextResponse(null, { status: 503 });
  }

  const upstream = buildTomTomMapTileRequest(tile, apiKey);

  try {
    const response = await fetch(upstream.url, {
      headers: upstream.headers,
      signal: AbortSignal.timeout(8_000)
    });
    const contentType = response.headers.get("content-type") ?? "";

    if (!response.ok || !contentType.startsWith("image/")) {
      return new NextResponse(null, {
        headers: { "Cache-Control": "no-store" },
        status: response.status >= 400 ? response.status : 502
      });
    }

    return new NextResponse(await response.arrayBuffer(), {
      headers: {
        "Cache-Control": CACHE_CONTROL,
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return new NextResponse(null, {
      headers: { "Cache-Control": "no-store" },
      status: 504
    });
  }
}

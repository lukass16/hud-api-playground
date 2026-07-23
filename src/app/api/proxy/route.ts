import { NextRequest, NextResponse } from "next/server";
import type { ProxyRequest } from "@/lib/types";

const BASE_URL = process.env.HUD_API_BASE_URL || "https://api.beta.hud.ai";

function isSafePath(path: string) {
  return path.startsWith("/v2/") || path === "/v2";
}

export async function POST(request: NextRequest) {
  let payload: ProxyRequest;

  try {
    payload = (await request.json()) as ProxyRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const method = payload.method?.toUpperCase();
  const path = payload.path?.trim();

  if (!method || !path) {
    return NextResponse.json({ error: "method and path are required" }, { status: 400 });
  }

  if (!isSafePath(path)) {
    return NextResponse.json({ error: "Only /v2 paths are allowed" }, { status: 400 });
  }

  if (path.includes("..") || path.includes("//")) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  const apiKey = payload.apiKey?.trim() || process.env.HUD_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Missing API key. Set HUD_API_KEY in .env.local or paste a key in the UI." },
      { status: 401 }
    );
  }

  const url = new URL(path, BASE_URL);
  for (const [key, value] of Object.entries(payload.query || {})) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };

  const init: RequestInit = {
    method,
    headers,
    cache: "no-store",
  };

  if (payload.body !== undefined && method !== "GET" && method !== "DELETE") {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(payload.body);
  }

  const started = Date.now();

  try {
    const upstream = await fetch(url, init);
    const durationMs = Date.now() - started;
    const rawText = await upstream.text();

    let body: unknown = rawText;
    if (rawText) {
      try {
        body = JSON.parse(rawText);
      } catch {
        body = rawText;
      }
    } else {
      body = null;
    }

    const responseHeaders: Record<string, string> = {};
    upstream.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    return NextResponse.json({
      ok: upstream.ok,
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
      durationMs,
      url: url.toString(),
      body,
      rawText,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Upstream request failed",
      },
      { status: 502 }
    );
  }
}

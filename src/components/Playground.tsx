"use client";

import { useEffect, useMemo, useState } from "react";
import { endpoints, fillPath, groupEndpointsByTag } from "@/lib/catalog";
import type { Endpoint, ProxyResponse } from "@/lib/types";
import { MethodBadge } from "./MethodBadge";

const STORAGE_KEY = "hud-api-playground-key";

function defaultParamValues(endpoint: Endpoint) {
  const values: Record<string, string> = {};
  for (const param of endpoint.params) {
    if (param.schema.default !== undefined && param.schema.default !== null) {
      values[param.name] = String(param.schema.default);
    } else if (param.name === "limit") {
      values[param.name] = "10";
    } else {
      values[param.name] = "";
    }
  }
  return values;
}

function pretty(value: unknown) {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function Playground() {
  const groups = useMemo(() => groupEndpointsByTag(), []);
  const defaultEndpoint =
    endpoints.find((item) => item.id === "list_jobs_v2_jobs_get") || endpoints[0];

  const [selectedId, setSelectedId] = useState(defaultEndpoint.id);
  const [search, setSearch] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [paramValues, setParamValues] = useState<Record<string, string>>(() =>
    defaultParamValues(defaultEndpoint)
  );
  const [bodyText, setBodyText] = useState(
    defaultEndpoint.exampleBody ? pretty(defaultEndpoint.exampleBody) : "{\n\n}"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<ProxyResponse | null>(null);

  const selected = endpoints.find((item) => item.id === selectedId) || defaultEndpoint;

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) setApiKey(saved);
  }, []);

  useEffect(() => {
    setParamValues(defaultParamValues(selected));
    setBodyText(selected.exampleBody ? pretty(selected.exampleBody) : "{\n\n}");
    setResponse(null);
    setError(null);
  }, [selected.id]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map(([tag, items]) => {
        const next = items.filter((item) => {
          const haystack = `${item.method} ${item.path} ${item.summary} ${item.tags.join(" ")}`.toLowerCase();
          return haystack.includes(q);
        });
        return [tag, next] as const;
      })
      .filter(([, items]) => items.length > 0);
  }, [groups, search]);

  const pathParams = selected.params.filter((param) => param.in === "path");
  const queryParams = selected.params.filter((param) => param.in === "query");

  async function sendRequest() {
    setLoading(true);
    setError(null);

    const pathValues: Record<string, string> = {};
    for (const param of pathParams) {
      pathValues[param.name] = paramValues[param.name] || "";
      if (param.required && !pathValues[param.name]) {
        setLoading(false);
        setError(`Missing required path param: ${param.name}`);
        return;
      }
    }

    const query: Record<string, string> = {};
    for (const param of queryParams) {
      const value = paramValues[param.name];
      if (value !== undefined && value !== "") {
        query[param.name] = value;
      } else if (param.required) {
        setLoading(false);
        setError(`Missing required query param: ${param.name}`);
        return;
      }
    }

    let body: unknown = undefined;
    if (selected.hasBody) {
      const trimmed = bodyText.trim();
      if (trimmed) {
        try {
          body = JSON.parse(trimmed);
        } catch {
          setLoading(false);
          setError("Request body is not valid JSON");
          return;
        }
      }
    }

    try {
      const res = await fetch("/api/proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: selected.method,
          path: fillPath(selected.path, pathValues),
          query,
          body,
          apiKey: apiKey.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok && data.error) {
        setResponse(null);
        setError(data.error);
      } else {
        setResponse(data as ProxyResponse);
      }
    } catch (err) {
      setResponse(null);
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="playground-shell">
      <aside
        style={{
          borderRight: "1px solid var(--line)",
          background: "rgba(255,255,255,0.72)",
          backdropFilter: "blur(10px)",
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
          maxHeight: "100vh",
        }}
      >
        <div style={{ padding: "20px 18px 12px", borderBottom: "1px solid var(--line)" }}>
          <div style={{ fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ink-muted)" }}>
            HUD
          </div>
          <h1 style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 600 }}>API Playground</h1>
          <p style={{ margin: "8px 0 0", color: "var(--ink-muted)", fontSize: 13, lineHeight: 1.4 }}>
            Pick any `/v2` request. Response renders below.
          </p>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter endpoints"
            style={{
              marginTop: 14,
              width: "100%",
              border: "1px solid var(--line)",
              borderRadius: 8,
              padding: "9px 11px",
              background: "var(--bg-elevated)",
            }}
          />
        </div>

        <div style={{ overflow: "auto", padding: "10px 10px 24px" }}>
          {filteredGroups.map(([tag, items]) => (
            <div key={tag} style={{ marginBottom: 14 }}>
              <div
                style={{
                  padding: "8px 8px 6px",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "var(--ink-muted)",
                }}
              >
                {tag}
              </div>
              <div style={{ display: "grid", gap: 2 }}>
                {items.map((endpoint) => {
                  const active = endpoint.id === selected.id;
                  return (
                    <button
                      key={endpoint.id}
                      type="button"
                      onClick={() => setSelectedId(endpoint.id)}
                      style={{
                        textAlign: "left",
                        border: "1px solid transparent",
                        borderRadius: 8,
                        padding: "8px 10px",
                        background: active ? "var(--accent-soft)" : "transparent",
                        borderColor: active ? "rgba(11,110,106,0.25)" : "transparent",
                        cursor: "pointer",
                        display: "grid",
                        gap: 2,
                      }}
                    >
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <MethodBadge method={endpoint.method} />
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: 12,
                            color: "var(--ink)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {endpoint.path}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--ink-muted)", paddingLeft: 60 }}>
                        {endpoint.summary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </aside>

      <main style={{ padding: "28px 32px 48px", minWidth: 0 }}>
        <section style={{ maxWidth: 980 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start" }}>
            <div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <MethodBadge method={selected.method} />
                <code style={{ fontFamily: "var(--font-mono)", fontSize: 18 }}>{selected.path}</code>
              </div>
              <h2 style={{ margin: "10px 0 0", fontSize: 28, fontWeight: 600 }}>{selected.summary || selected.id}</h2>
            </div>
            <button
              type="button"
              onClick={sendRequest}
              disabled={loading}
              style={{
                border: "none",
                borderRadius: 10,
                padding: "12px 18px",
                background: "var(--accent)",
                color: "white",
                fontWeight: 600,
                cursor: loading ? "wait" : "pointer",
                opacity: loading ? 0.7 : 1,
                minWidth: 120,
              }}
            >
              {loading ? "Sending…" : "Send"}
            </button>
          </div>

          <div
            style={{
              marginTop: 22,
              display: "grid",
              gap: 14,
              padding: 16,
              border: "1px solid var(--line)",
              borderRadius: 12,
              background: "rgba(255,255,255,0.8)",
            }}
          >
            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontSize: 13, color: "var(--ink-muted)" }}>
                API key (optional if `HUD_API_KEY` is set server-side)
              </span>
              <input
                type="password"
                value={apiKey}
                onChange={(event) => {
                  const value = event.target.value;
                  setApiKey(value);
                  window.localStorage.setItem(STORAGE_KEY, value);
                }}
                placeholder="sk-hud-..."
                style={{
                  border: "1px solid var(--line)",
                  borderRadius: 8,
                  padding: "10px 12px",
                  fontFamily: "var(--font-mono)",
                  fontSize: 13,
                }}
              />
            </label>

            {pathParams.length > 0 && (
              <div>
                <div style={{ fontSize: 13, color: "var(--ink-muted)", marginBottom: 8 }}>Path params</div>
                <div style={{ display: "grid", gap: 8 }}>
                  {pathParams.map((param) => (
                    <label key={param.name} style={{ display: "grid", gap: 4 }}>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
                        {param.name}
                        {param.required ? " *" : ""}
                      </span>
                      <input
                        value={paramValues[param.name] || ""}
                        onChange={(event) =>
                          setParamValues((prev) => ({ ...prev, [param.name]: event.target.value }))
                        }
                        placeholder={param.description || param.name}
                        style={{
                          border: "1px solid var(--line)",
                          borderRadius: 8,
                          padding: "9px 11px",
                          fontFamily: "var(--font-mono)",
                          fontSize: 13,
                        }}
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {queryParams.length > 0 && (
              <div>
                <div style={{ fontSize: 13, color: "var(--ink-muted)", marginBottom: 8 }}>Query params</div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 8,
                  }}
                >
                  {queryParams.map((param) => (
                    <label key={param.name} style={{ display: "grid", gap: 4 }}>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
                        {param.name}
                        {param.required ? " *" : ""}
                      </span>
                      {param.schema.enum ? (
                        <select
                          value={paramValues[param.name] || ""}
                          onChange={(event) =>
                            setParamValues((prev) => ({ ...prev, [param.name]: event.target.value }))
                          }
                          style={{
                            border: "1px solid var(--line)",
                            borderRadius: 8,
                            padding: "9px 11px",
                            background: "white",
                          }}
                        >
                          <option value="">-</option>
                          {param.schema.enum.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          value={paramValues[param.name] || ""}
                          onChange={(event) =>
                            setParamValues((prev) => ({ ...prev, [param.name]: event.target.value }))
                          }
                          placeholder={param.description || String(param.schema.default ?? "")}
                          style={{
                            border: "1px solid var(--line)",
                            borderRadius: 8,
                            padding: "9px 11px",
                            fontFamily: "var(--font-mono)",
                            fontSize: 13,
                          }}
                        />
                      )}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {selected.hasBody && (
              <label style={{ display: "grid", gap: 6 }}>
                <span style={{ fontSize: 13, color: "var(--ink-muted)" }}>JSON body</span>
                <textarea
                  value={bodyText}
                  onChange={(event) => setBodyText(event.target.value)}
                  rows={12}
                  style={{
                    border: "1px solid var(--line)",
                    borderRadius: 8,
                    padding: 12,
                    fontFamily: "var(--font-mono)",
                    fontSize: 12,
                    lineHeight: 1.45,
                    resize: "vertical",
                    background: "#f8fafb",
                  }}
                />
              </label>
            )}
          </div>

          <section style={{ marginTop: 28 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                marginBottom: 10,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Response</h3>
              {response && (
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--ink-muted)" }}>
                  <span style={{ color: response.ok ? "var(--ok)" : "var(--danger)", fontWeight: 600 }}>
                    {response.status} {response.statusText}
                  </span>
                  {" · "}
                  {response.durationMs}ms
                </div>
              )}
            </div>

            {error && (
              <div
                style={{
                  border: "1px solid rgba(155,44,44,0.25)",
                  background: "rgba(155,44,44,0.06)",
                  color: "var(--danger)",
                  borderRadius: 10,
                  padding: "12px 14px",
                  marginBottom: 12,
                  fontSize: 14,
                }}
              >
                {error}
              </div>
            )}

            <pre
              style={{
                margin: 0,
                border: "1px solid var(--line)",
                borderRadius: 12,
                background: "#101820",
                color: "#e7eef3",
                padding: 16,
                minHeight: 280,
                overflow: "auto",
                fontFamily: "var(--font-mono)",
                fontSize: 12,
                lineHeight: 1.5,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {response
                ? pretty(response.body)
                : error
                  ? ""
                  : "// Select an endpoint and press Send"}
            </pre>

            {response?.url && (
              <div
                style={{
                  marginTop: 8,
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  color: "var(--ink-muted)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {response.url}
              </div>
            )}
          </section>
        </section>
      </main>

    </div>
  );
}

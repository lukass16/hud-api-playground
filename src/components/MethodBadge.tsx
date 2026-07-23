import type { HttpMethod } from "@/lib/types";

const colors: Record<HttpMethod, string> = {
  GET: "var(--get)",
  POST: "var(--post)",
  PUT: "var(--put)",
  PATCH: "var(--patch)",
  DELETE: "var(--delete)",
};

export function MethodBadge({ method }: { method: HttpMethod }) {
  return (
    <span
      style={{
        color: colors[method],
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: "0.04em",
        minWidth: 52,
        display: "inline-block",
      }}
    >
      {method}
    </span>
  );
}

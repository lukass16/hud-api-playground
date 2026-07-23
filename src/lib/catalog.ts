import catalog from "./endpoints.json";
import type { Endpoint, EndpointCatalog } from "./types";

export const endpointCatalog = catalog as EndpointCatalog;

export const endpoints: Endpoint[] = endpointCatalog.endpoints;

export const endpointsById = new Map(endpoints.map((endpoint) => [endpoint.id, endpoint]));

export const tagOrder = [
  "jobs",
  "traces",
  "rollouts",
  "tasksets",
  "tasks",
  "registry",
  "builds",
  "models",
  "env-vars",
  "member-secrets",
  "instances",
  "completions",
  "usage",
  "limits",
  "uploads",
  "inference",
  "other",
];

export function groupEndpointsByTag(items: Endpoint[] = endpoints) {
  const groups = new Map<string, Endpoint[]>();
  for (const endpoint of items) {
    const tag = endpoint.tags[0] || "other";
    const list = groups.get(tag) || [];
    list.push(endpoint);
    groups.set(tag, list);
  }

  return [...groups.entries()].sort(([a], [b]) => {
    const ai = tagOrder.indexOf(a);
    const bi = tagOrder.indexOf(b);
    const av = ai === -1 ? 999 : ai;
    const bv = bi === -1 ? 999 : bi;
    if (av !== bv) return av - bv;
    return a.localeCompare(b);
  });
}

export function fillPath(template: string, pathParams: Record<string, string>) {
  return template.replace(/\{([^}]+)\}/g, (_, key: string) => {
    const value = pathParams[key];
    if (!value) return `{${key}}`;
    return encodeURIComponent(value);
  });
}

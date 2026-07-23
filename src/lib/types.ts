export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ParamSchema = {
  type?: string;
  format?: string;
  enum?: string[];
  default?: unknown;
  description?: string;
  example?: unknown;
  properties?: Record<string, ParamSchema | null>;
  required?: string[];
  items?: ParamSchema | null;
  anyOf?: Array<ParamSchema | null>;
  oneOf?: Array<ParamSchema | null>;
  allOf?: Array<ParamSchema | null>;
};

export type EndpointParam = {
  name: string;
  in: "path" | "query" | "header" | "cookie";
  required: boolean;
  description: string;
  schema: ParamSchema;
};

export type Endpoint = {
  id: string;
  method: HttpMethod;
  path: string;
  summary: string;
  description: string;
  tags: string[];
  params: EndpointParam[];
  hasBody: boolean;
  bodySchema: ParamSchema | null;
  exampleBody: unknown;
};

export type EndpointCatalog = {
  baseUrl: string;
  generatedAt: string;
  endpoints: Endpoint[];
};

export type ProxyRequest = {
  method: HttpMethod;
  path: string;
  query?: Record<string, string>;
  body?: unknown;
  apiKey?: string;
};

export type ProxyResponse = {
  ok: boolean;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  durationMs: number;
  url: string;
  body: unknown;
  rawText: string;
};

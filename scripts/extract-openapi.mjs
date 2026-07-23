import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const source = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(root, "openapi.json");

if (!fs.existsSync(source)) {
  console.error(`OpenAPI file not found: ${source}`);
  console.error("Usage: node scripts/extract-openapi.mjs [path/to/openapi.json]");
  process.exit(1);
}

const openapi = JSON.parse(fs.readFileSync(source, "utf8"));
const schemas = openapi.components?.schemas || {};

function resolve(node) {
  if (!node || !node.$ref) return node;
  const name = node.$ref.split("/").pop();
  return schemas[name] || node;
}

function simplifySchema(schema, depth = 0) {
  if (!schema || depth > 4) return null;
  if (schema.$ref) {
    return simplifySchema(resolve(schema), depth + 1);
  }
  if (schema.anyOf) {
    return { anyOf: schema.anyOf.map((item) => simplifySchema(item, depth + 1)) };
  }
  if (schema.oneOf) {
    return { oneOf: schema.oneOf.map((item) => simplifySchema(item, depth + 1)) };
  }
  if (schema.allOf) {
    return { allOf: schema.allOf.map((item) => simplifySchema(item, depth + 1)) };
  }

  const out = {};
  if (schema.type) out.type = schema.type;
  if (schema.format) out.format = schema.format;
  if (schema.enum) out.enum = schema.enum;
  if (schema.default !== undefined) out.default = schema.default;
  if (schema.description) out.description = schema.description;
  if (schema.example !== undefined) out.example = schema.example;
  if (schema.properties) {
    out.properties = {};
    for (const [key, value] of Object.entries(schema.properties)) {
      out.properties[key] = simplifySchema(value, depth + 1);
    }
  }
  if (schema.required) out.required = schema.required;
  if (schema.items) out.items = simplifySchema(schema.items, depth + 1);
  return out;
}

function exampleFromSchema(schema) {
  if (!schema) return {};
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (schema.enum?.length) return schema.enum[0];
  if (schema.type === "object" || schema.properties) {
    const obj = {};
    for (const [key, value] of Object.entries(schema.properties || {})) {
      const nested = exampleFromSchema(value);
      if (nested !== undefined) obj[key] = nested;
    }
    return obj;
  }
  if (schema.type === "array") {
    return [exampleFromSchema(schema.items)].filter((value) => value !== undefined);
  }
  if (schema.type === "boolean") return false;
  if (schema.type === "integer" || schema.type === "number") return 0;
  if (schema.type === "string") return "";
  if (schema.anyOf) {
    const nonNull = schema.anyOf.find((item) => item && item.type !== "null");
    return exampleFromSchema(nonNull || schema.anyOf[0]);
  }
  return undefined;
}

const endpoints = [];
for (const [route, methods] of Object.entries(openapi.paths || {})) {
  for (const [method, op] of Object.entries(methods)) {
    if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
    const jsonSchema = op.requestBody?.content?.["application/json"]?.schema;
    const bodySchema = jsonSchema ? simplifySchema(resolve(jsonSchema)) : null;
    endpoints.push({
      id: op.operationId || `${method}_${route}`,
      method: method.toUpperCase(),
      path: route,
      summary: op.summary || "",
      description: op.description || "",
      tags: op.tags?.length ? op.tags : ["other"],
      params: (op.parameters || []).map((param) => ({
        name: param.name,
        in: param.in,
        required: !!param.required,
        description: param.description || param.schema?.description || "",
        schema: simplifySchema(param.schema) || {},
      })),
      hasBody: !!op.requestBody,
      bodySchema,
      exampleBody: bodySchema ? exampleFromSchema(bodySchema) : null,
    });
  }
}

endpoints.sort((a, b) => {
  const tagA = a.tags[0] || "";
  const tagB = b.tags[0] || "";
  if (tagA !== tagB) return tagA.localeCompare(tagB);
  if (a.path !== b.path) return a.path.localeCompare(b.path);
  return a.method.localeCompare(b.method);
});

const outDir = path.join(root, "src", "lib");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, "endpoints.json"),
  JSON.stringify(
    {
      baseUrl: "https://api.beta.hud.ai",
      generatedAt: new Date().toISOString(),
      endpoints,
    },
    null,
    2
  )
);

console.log(`Wrote ${endpoints.length} endpoints to src/lib/endpoints.json`);

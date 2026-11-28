/* eslint-disable @typescript-eslint/no-explicit-any */
// Converts a contract schema (draft 2020-12) into the subset accepted by OpenAI Structured Outputs strict.
// The full contract schema is still validated AFTER parsing (gates). Differences: see ADR-006.
// Contract schemas already have additionalProperties:false and every property in required,
// so the only change is dropping keywords the provider does not accept.
export const STRIPPED_KEYWORDS = ["uniqueItems", "minLength", "maxLength", "$schema", "$id"] as const;

export function toStrict(schema: any): any {
  if (Array.isArray(schema)) return schema.map(toStrict);
  if (!schema || typeof schema !== "object") return schema;
  const out: any = {};
  for (const [k, v] of Object.entries(schema)) {
    if ((STRIPPED_KEYWORDS as readonly string[]).includes(k)) continue;
    if (k === "properties") {
      // keys here are property NAMES (e.g. "pattern"), not keywords: keep them all.
      out.properties = Object.fromEntries(Object.entries(v as object).map(([pk, pv]) => [pk, toStrict(pv)]));
    } else {
      out[k] = toStrict(v);
    }
  }
  if (out.type === "object" && out.properties) {
    out.additionalProperties = false;
    out.required = Object.keys(out.properties);
  }
  return out;
}

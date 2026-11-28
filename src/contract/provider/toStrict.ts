/* eslint-disable @typescript-eslint/no-explicit-any */
// Converts a contract schema (draft 2020-12) into the subset accepted by OpenAI Structured Outputs strict.
// The full contract schema is still validated AFTER parsing (gates). Differences: see ADR-006.
// Contract schemas already have additionalProperties:false and every property in required,
// so the only change is dropping keywords the provider does not accept.
export const STRIPPED_KEYWORDS = ["uniqueItems", "minLength", "maxLength", "$schema", "$id"] as const;

// Anthropic structured outputs also reject numeric and array-size constraints (ADR-006).
export const ANTHROPIC_EXTRA_STRIPPED = ["minimum", "maximum", "minItems", "maxItems", "multipleOf"] as const;

export function toStrict(schema: any, extra: readonly string[] = []): any {
  if (Array.isArray(schema)) return schema.map((x) => toStrict(x, extra));
  if (!schema || typeof schema !== "object") return schema;
  const out: any = {};
  for (const [k, v] of Object.entries(schema)) {
    if ((STRIPPED_KEYWORDS as readonly string[]).includes(k) || extra.includes(k)) continue;
    if (k === "properties") {
      // keys here are property NAMES (e.g. "pattern"), not keywords: keep them all.
      out.properties = Object.fromEntries(Object.entries(v as object).map(([pk, pv]) => [pk, toStrict(pv, extra)]));
    } else {
      out[k] = toStrict(v, extra);
    }
  }
  // Anthropic: a nullable enum must be anyOf[{type, enum without null}, {type:"null"}] (same set of values).
  if (extra.length && Array.isArray(out.type) && out.type.includes("null") && out.type.length === 2) {
    const base = out.type.find((t: string) => t !== "null");
    const { type: _t, enum: en, ...rest } = out;
    void _t;
    const nonNull = en ? { type: base, enum: en.filter((x: unknown) => x !== null) } : { type: base };
    return { ...rest, anyOf: [nonNull, { type: "null" }] };
  }
  if (out.type === "object" && out.properties) {
    out.additionalProperties = false;
    out.required = Object.keys(out.properties);
  }
  return out;
}

// Loads the frozen v0.6 contract schemas and compiles them with ajv (draft 2020-12).
// contract/v0.6/ is read-only: never edit those files, only read them.
import Ajv2020, { type ErrorObject, type ValidateFunction } from "ajv/dist/2020";
import inputSchema from "../../contract/v0.6/09_input.schema.json";
import evidenceSchema from "../../contract/v0.6/03_evidence.schema.json";
import decisionSchema from "../../contract/v0.6/04_decision.schema.json";
import reviewSchema from "../../contract/v0.6/10_review.schema.json";
import memorySchema from "../../contract/v0.6/14_language_progress.schema.json";

export const SCHEMAS = {
  input: inputSchema,
  E: evidenceSchema,
  D: decisionSchema,
  review: reviewSchema,
  memory: memorySchema,
} as const;

export type SchemaKey = keyof typeof SCHEMAS;

const ajv = new Ajv2020({ allErrors: true, strict: false });
const compiled = new Map<SchemaKey, ValidateFunction>();

function validator(key: SchemaKey): ValidateFunction {
  let v = compiled.get(key);
  if (!v) {
    v = ajv.compile(SCHEMAS[key] as object);
    compiled.set(key, v);
  }
  return v;
}

export type GateError = { code: string; path: string; message: string };

export function validateSchema(key: SchemaKey, data: unknown): GateError[] {
  const v = validator(key);
  if (v(data)) return [];
  return (v.errors ?? []).slice(0, 25).map((e: ErrorObject) => ({
    code: `schema_${key}`,
    path: e.instancePath || "/",
    message: `${e.message ?? "invalid"}${e.params ? " " + JSON.stringify(e.params) : ""}`,
  }));
}

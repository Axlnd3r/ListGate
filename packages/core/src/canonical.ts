// Canonical JSON and the assumptions hash (PLAN Task 7).
// The hash lets anyone re-run the same inputs and check they get the same verdict.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { D } from "./decimal.js";

function encode(x: unknown): string | undefined {
  if (x === undefined) return undefined;
  if (x === null) return "null";
  if (D.isDecimal(x)) return JSON.stringify((x as InstanceType<typeof D>).toFixed());
  switch (typeof x) {
    case "string":
      return JSON.stringify(x);
    case "boolean":
      return x ? "true" : "false";
    case "number":
      if (!Number.isInteger(x)) {
        throw new TypeError(`canonicalJson: non-integer number ${x}; use Decimal for fractions.`);
      }
      return String(x);
    case "bigint":
      return JSON.stringify(x.toString());
    case "object": {
      if (Array.isArray(x)) {
        return `[${x.map((v) => encode(v) ?? "null").join(",")}]`;
      }
      const obj = x as Record<string, unknown>;
      const parts: string[] = [];
      for (const key of Object.keys(obj).sort()) {
        const v = encode(obj[key]);
        if (v !== undefined) parts.push(`${JSON.stringify(key)}:${v}`);
      }
      return `{${parts.join(",")}}`;
    }
    default:
      throw new TypeError(`canonicalJson: unsupported type ${typeof x}.`);
  }
}

export function canonicalJson(x: unknown): string {
  return encode(x) ?? "null";
}

export function sha256Hex(text: string): string {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

import type { AbiParameter } from "viem";

/** Turns a typed form value into the value viem encodes for `param`; throws a readable error on bad input. */
export const parseFunctionArg = (param: AbiParameter, raw: unknown): unknown => {
  const { type } = param;
  const fail = (expected: string): never => {
    throw new Error(`${param.name || type}: expected ${expected}`);
  };
  const array = /^(.*)\[\d*\]$/.exec(type);

  if (array || type === "tuple") {
    let value = raw;
    if (typeof raw === "string") {
      try {
        value = JSON.parse(raw);
      } catch {
        value = undefined;
      }
    }
    if (!Array.isArray(value)) return fail('a JSON array, e.g. ["1", "2"]');
    if (array) return value.map((item) => parseFunctionArg({ ...param, type: array[1] }, item));
    const { components } = param as { components: readonly AbiParameter[] };
    if (value.length !== components.length) fail(`${components.length} tuple fields`);
    return components.map((component, i) => parseFunctionArg(component, value[i]));
  }

  if (type === "string") return typeof raw === "string" ? raw : fail("a string");

  const text = typeof raw === "string" ? raw.trim() : raw;
  if (text === "" || text === undefined || text === null) return fail("a value");

  if (/^u?int\d*$/.test(type)) {
    // JSON numbers above 2^53 have already lost precision.
    const whole = typeof text === "number" ? Number.isSafeInteger(text) : /^-?\d+$/.test(String(text));
    return whole ? BigInt(text as string | number) : fail("a whole number (quote large numbers in arrays)");
  }
  if (type === "bool") {
    if (text === true || text === "true") return true;
    if (text === false || text === "false") return false;
    return fail("true or false");
  }
  if (type.startsWith("bytes")) {
    const hex = String(text).startsWith("0x") ? String(text) : `0x${text}`;
    return /^0x([0-9a-fA-F]{2})*$/.test(hex) ? hex : fail("whole bytes in hex");
  }
  // address: viem's encoder rejects invalid and wrongly checksummed addresses.
  return text;
};

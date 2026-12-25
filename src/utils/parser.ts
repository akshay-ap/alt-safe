import { Parser } from "expr-eval-fork";
import { SENTINEL_ADDRESS } from "./storageReader";

const indexOfAddress = (list: unknown, address: string) =>
  Array.isArray(list) ? list.findIndex((item) => String(item).toLowerCase() === String(address).toLowerCase()) : -1;

export const createBigIntParser = () => {
  // Templates only need operators and the functions below; no assignment or inline function definitions.
  const parser = new Parser({ operators: { assignment: false, fndef: false } });

  // Add BigInt comparison functions
  parser.functions = {
    ...parser.functions,
    bigIntLte: (a: string, b: string) => BigInt(a) <= BigInt(b),
    bigIntGte: (a: string, b: string) => BigInt(a) >= BigInt(b),
    bigIntLt: (a: string, b: string) => BigInt(a) < BigInt(b),
    bigIntGt: (a: string, b: string) => BigInt(a) > BigInt(b),
    bigIntEq: (a: string, b: string) => BigInt(a) === BigInt(b),
    bigIntAdd: (a: string, b: string) => BigInt(a) + BigInt(b),
    bigIntSub: (a: string, b: string) => BigInt(a) - BigInt(b),
    bigIntMul: (a: string, b: string) => BigInt(a) * BigInt(b),
    bigIntDiv: (a: string, b: string) => BigInt(a) / BigInt(b),
    // Validation helpers return false instead of throwing on missing or malformed values.
    inRange: (value: string, min: unknown, max: unknown) => {
      try {
        return /^\d+$/.test(value) && BigInt(min as string) <= BigInt(value) && BigInt(value) <= BigInt(max as string);
      } catch {
        return false;
      }
    },
    includesAddress: (list: unknown, address: string) => indexOfAddress(list, address) !== -1,
    // Predecessor in a Safe linked list (owners, modules) as removeOwner/swapOwner/disableModule expect it.
    prevAddress: (list: unknown, address: string) => {
      const index = indexOfAddress(list, address);
      if (index === -1) throw new Error(`${address} is not in the Safe's current list`);
      return index === 0 ? SENTINEL_ADDRESS : (list as string[])[index - 1];
    },
  };

  return parser;
};

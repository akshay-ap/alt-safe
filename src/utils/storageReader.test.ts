import {
  type Address,
  createPublicClient,
  custom,
  decodeFunctionData,
  encodeFunctionResult,
  getAddress,
  zeroHash,
} from "viem";
import { describe, expect, it } from "vitest";
import safeABI from "../abis/Safe.json";
import { fetchStorageData, SENTINEL_ADDRESS } from "./storageReader";

const modules = Array.from({ length: 23 }, (_, i) => getAddress(`0x${(i + 16).toString(16).padStart(40, "0")}`));

// Safe's getModulesPaginated: 1.3.0 returns the first unreturned module as `next`, 1.4.1+ the last returned one.
const paginate = (version: "1.3.0" | "1.4.1", start: Address, pageSize: number): [Address[], Address] => {
  const from = start === SENTINEL_ADDRESS ? 0 : modules.indexOf(start) + 1;
  const page = modules.slice(from, from + pageSize);
  const following = modules[from + pageSize] ?? SENTINEL_ADDRESS;
  if (following === SENTINEL_ADDRESS) return [page, SENTINEL_ADDRESS];
  return [page, version === "1.3.0" ? following : page[page.length - 1]];
};

const clientFor = (version: "1.3.0" | "1.4.1") =>
  createPublicClient({
    transport: custom({
      async request({ method, params }) {
        if (method === "eth_getStorageAt") return zeroHash;
        if (method === "eth_getCode") return "0x00";
        if (method !== "eth_call") throw new Error(method);
        const { functionName, args } = decodeFunctionData({ abi: safeABI, data: params[0].data });
        const result = functionName === "getOwners" ? [] : paginate(version, args?.[0] as Address, Number(args?.[1]));
        return encodeFunctionResult({ abi: safeABI, functionName, result });
      },
    }),
  });

describe("fetchStorageData", () => {
  it.each(["1.3.0", "1.4.1"] as const)("reads every module of a %s Safe", async (version) => {
    const { storage } = await fetchStorageData("0x00000000000000000000000000000000000000aa", clientFor(version));
    expect(storage.modules).toEqual(modules);
  });

  it("stops on a contract whose module list loops back", async () => {
    const looping = createPublicClient({
      transport: custom({
        async request({ method, params }) {
          if (method === "eth_getStorageAt") return zeroHash;
          if (method === "eth_getCode") return "0x00";
          const { functionName } = decodeFunctionData({ abi: safeABI, data: params[0].data });
          const result = functionName === "getOwners" ? [] : [modules.slice(0, 10), modules[0]];
          return encodeFunctionResult({ abi: safeABI, functionName, result });
        },
      }),
    });
    await expect(fetchStorageData("0x00000000000000000000000000000000000000aa", looping)).rejects.toThrow("loops back");
  });
});

import { encodeFunctionData, zeroAddress } from "viem";
import { describe, expect, it, vi } from "vitest";
import safeAbi from "../abis/Safe.json";
import { describeSetup } from "./setupCalldata";
import { calculateInitData } from "./utils";

vi.mock("../wagmi", () => ({ config: {} }));

const [A, B, HANDLER, SETUP, MODULE] = ["1", "2", "3", "4", "5"].map((d) => `0x${d.repeat(40)}` as const);

describe("describeSetup", () => {
  it("labels every setup argument and names the modules", () => {
    expect(describeSetup(calculateInitData([A, B], 2, HANDLER, SETUP, [MODULE]))).toEqual([
      { label: "Owners", addresses: [A, B] },
      { label: "Required signatures", value: "2 of 2" },
      { label: "Setup contract (delegatecall)", addresses: [SETUP] },
      { label: "Modules to enable", addresses: [MODULE] },
      { label: "Fallback handler", addresses: [HANDLER] },
      { label: "Payment token", addresses: [zeroAddress] },
      { label: "Payment", value: "0" },
      { label: "Payment receiver", addresses: [zeroAddress] },
    ]);
  });

  it("says when there is no setup call", () => {
    expect(describeSetup(calculateInitData([A], 1, HANDLER))[3]).toEqual({ label: "Setup call data", value: "None" });
  });

  it("shows setup call data it can't decode as is", () => {
    const initData = encodeFunctionData({
      abi: safeAbi,
      functionName: "setup",
      args: [[A], 1n, SETUP, "0xdeadbeef", HANDLER, zeroAddress, 0n, zeroAddress],
    });
    expect(describeSetup(initData)[3]).toEqual({ label: "Setup call data", value: "0xdeadbeef" });
  });

  it("rejects calldata of another function", () => {
    expect(() => describeSetup(encodeFunctionData({ abi: safeAbi, functionName: "nonce" }))).toThrow("setup");
  });
});

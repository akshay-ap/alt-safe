import { describe, expect, it } from "vitest";
import { supportedChains } from "../wagmi";
import { _CHAIN_SHORT_NAMES, dropChainPrefix } from "./chainPrefix";

const ADDRESS = "0x3C46Bd45eB70E441aedeefE568C0322CFA4fE17A";

describe("dropChainPrefix", () => {
  it("drops the prefix of the current network", () => {
    expect(dropChainPrefix(`eth:${ADDRESS}`, 1)).toBe(ADDRESS);
    expect(dropChainPrefix(` sep:${ADDRESS}\n`, 11155111)).toBe(ADDRESS);
  });

  it("keeps another network's prefix, so the field stays invalid", () => {
    for (const value of [`base:${ADDRESS}`, `ETH:${ADDRESS}`]) expect(dropChainPrefix(value, 1)).toBe(value);
    expect(dropChainPrefix(`eth:${ADDRESS}`, 8453)).toBe(`eth:${ADDRESS}`);
  });

  it("leaves everything else as typed", () => {
    for (const value of ["", "eth:", "eth:0x12", `eth:${ADDRESS}:1`, ADDRESS, "USDC"])
      expect(dropChainPrefix(value, 1)).toBe(value);
  });

  it("knows a prefix for every public network", () => {
    const HARDHAT = 31337;
    expect(supportedChains.filter(({ id }) => id !== HARDHAT && !_CHAIN_SHORT_NAMES[id])).toEqual([]);
    expect(dropChainPrefix(`undefined:${ADDRESS}`, HARDHAT)).toBe(`undefined:${ADDRESS}`);
  });
});

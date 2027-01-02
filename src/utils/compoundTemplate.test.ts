import { type AbiFunction, encodeFunctionData, getAddress, parseAbiItem } from "viem";
import { describe, expect, it } from "vitest";
import CompoundV3 from "../templates/CompoundV3.json";
import { supportedChains } from "../wagmi";
import { createBigIntParser } from "./parser";

const asset = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";

describe("Compound v3 template", () => {
  // Selectors of Comet's supply(address,uint256) and withdraw(address,uint256).
  it.each([
    ["Supply or repay", "0xf2b9fdb8"],
    ["Withdraw or borrow", "0xf3fef3a3"],
  ])("%s calls the market with the token and amount", (name, selector) => {
    const spec = CompoundV3.actions.find((action) => action.name === name);
    if (!spec) throw new Error(name);
    const abiItem = parseAbiItem(spec.functionSignature) as AbiFunction;
    const args = spec.onFinalize.calldataArgs.map((arg) =>
      createBigIntParser()
        .parse(arg)
        .evaluate({ inputs: { asset, amount: "1000000" } }),
    );
    expect(encodeFunctionData({ abi: [abiItem], args })).toBe(
      `${selector}${asset.slice(2).toLowerCase().padStart(64, "0")}${(1000000).toString(16).padStart(64, "0")}`,
    );
  });

  it("offers checksummed markets on every network it is listed for", () => {
    for (const { inputs } of CompoundV3.actions) {
      const options = inputs.find((input) => input.name === "market")?.options ?? [];
      expect(options.map((option) => option.chainId)).toEqual(CompoundV3.chainIds);
      for (const { value } of options.flatMap((option) => option.options)) expect(value).toBe(getAddress(value));
    }
    for (const id of CompoundV3.chainIds) expect(supportedChains.some((chain) => chain.id === id)).toBe(true);
  });
});

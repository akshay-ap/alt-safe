import { type AbiFunction, decodeFunctionData, encodeFunctionData, parseAbiItem } from "viem";
import { describe, expect, it } from "vitest";
import Aave from "../templates/Aave.json";
import { createBigIntParser } from "./parser";

const safe = "0x0000000000000000000000000000000000000001";
const pool = "0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2";
const asset = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";

// Encodes an action the same way TransactionInputBuilder.handleSubmit does.
const encode = (name: string, inputs: Record<string, string>) => {
  const spec = Aave.actions.find((action) => action.name === name);
  if (!spec || !("calldataArgs" in spec.onFinalize)) throw new Error(name);
  const abiItem = parseAbiItem(spec.functionSignature) as AbiFunction;
  const parser = createBigIntParser();
  const args = spec.onFinalize.calldataArgs.map((arg) =>
    parser.parse(arg).evaluate({ context: { safeAddress: safe }, inputs }),
  );
  const data = encodeFunctionData({ abi: [abiItem], functionName: abiItem.name, args });
  return { inputs: spec.inputs, args: decodeFunctionData({ abi: [abiItem], data }).args };
};

describe("Aave template", () => {
  it("borrows a typed amount at the variable rate", () => {
    const { inputs, args } = encode("Borrow", { pool, asset, amount: "1000000", referralCode: "0", onBehalfOf: safe });
    expect(inputs.find((input) => input.name === "amount")?.type).toBe("text");
    expect(inputs.some((input) => input.name === "interestRateMode")).toBe(false);
    expect(args).toEqual([asset, 1000000n, 2n, 0, safe]);
  });

  it("repays at the variable rate", () => {
    const { inputs, args } = encode("Repay", { pool, asset, amount: "1000000", onBehalfOf: safe });
    expect(inputs.some((input) => input.name === "interestRateMode")).toBe(false);
    expect(args).toEqual([asset, 1000000n, 2n, safe]);
  });
});

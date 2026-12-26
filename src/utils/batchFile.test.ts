import { encodeFunctionData, erc20Abi, parseAbi } from "viem";
import { describe, expect, it } from "vitest";
import { TransactionType } from "../context/types";
import { parseBatchFile } from "./batchFile";

const USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
const TO = "0x3C46Bd45eB70E441aedeefE568C0322CFA4fE17A";
const transfer = {
  name: "transfer",
  payable: false,
  inputs: [
    { internalType: "address", name: "to", type: "address" },
    { internalType: "uint256", name: "value", type: "uint256" },
  ],
};
const transferData = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [TO, 5n] });
const load = (tx: object, chainId: unknown = "1") =>
  parseBatchFile(JSON.stringify({ version: "1.0", chainId, meta: {}, transactions: [tx] }), 1);
const loaded = (tx: object) => {
  const result = load(tx);
  if (!result.ok) throw new Error(result.error);
  return result.transactions[0];
};

describe("parseBatchFile", () => {
  it("encodes a method and its values when the data is null", () => {
    const values = { to: TO, value: "5" };
    const tx = loaded({ to: USDC, value: "0", data: null, contractMethod: transfer, contractInputsValues: values });
    expect(tx).toMatchObject({ type: TransactionType.CONTRACT_CALL, actionName: "transfer", to: USDC, value: "0" });
    expect(tx.data).toBe(transferData);
  });

  it("encodes array and tuple values", () => {
    const abi = parseAbi(["function f(address[] a, (uint256 x, bool y) t)"]);
    const contractInputsValues = { a: `["${TO}"]`, t: '["7", true]' };
    const contractMethod = { name: "f", payable: false, inputs: abi[0].inputs };
    const tx = loaded({ to: USDC, value: "0", data: null, contractMethod, contractInputsValues });
    expect(tx.data).toBe(encodeFunctionData({ abi, args: [[TO], { x: 7n, y: true }] }));
  });

  it("keeps the data of a raw call, and reads a transfer without data as native", () => {
    expect(loaded({ to: USDC, value: "0", data: transferData, contractMethod: null }).data).toBe(transferData);
    const native = { type: TransactionType.ETH_TRANSFER, value: "1000", data: "0x" };
    expect(loaded({ to: TO.toLowerCase(), value: "1000", data: null })).toMatchObject({ ...native, to: TO });
    const tally = { name: "transfer", inputs: [], payable: true };
    expect(loaded({ to: TO, value: "1000", data: null, contractMethod: tally })).toMatchObject(native);
  });

  it("never titles an action with a method its data does not call", () => {
    const unnamed = { name: "transfer", inputs: [] };
    expect(loaded({ to: USDC, value: "0", data: transferData, contractMethod: unnamed }).actionName).toBe(
      "Contract call",
    );
    const approve = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [TO, 5n] });
    const result = load({ to: USDC, value: "0", data: approve, contractMethod: transfer });
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("does not call transfer") });
  });

  it("refuses another network, broken JSON and bad fields", () => {
    const good = { to: TO, value: "1", data: null };
    expect(load(good, 1).ok).toBe(true);
    expect(load(good, "10").ok).toBe(false);
    expect(load(good, null).ok).toBe(false);
    for (const text of ["{", "null", "[]", '{"chainId":"1","transactions":[]}']) {
      expect(parseBatchFile(text, 1).ok).toBe(false);
    }
    for (const bad of [
      { to: "0x123" },
      { value: "0.5" },
      { value: "-1" },
      { value: 1e21 },
      { value: undefined },
      { value: (2n ** 256n).toString() },
      { data: "0xabc" },
      { data: transferData, contractMethod: { name: "transfer" } },
      { contractMethod: transfer, contractInputsValues: { to: TO } },
      { contractMethod: transfer, contractInputsValues: null },
      {
        contractMethod: { name: "f", inputs: [{ type: "address" }, { type: "address" }] },
        contractInputsValues: { "": TO },
      },
      { operation: 1 },
    ]) {
      expect(
        load({ ...good, ...bad }),
        JSON.stringify(bad, (_k, v) => v ?? null),
      ).toMatchObject({ ok: false });
    }
  });
});

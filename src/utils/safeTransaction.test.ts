import { getBytecode, readContract } from "@wagmi/core";
import { decodeFunctionData, getAddress, keccak256, toEventSelector, toHex, zeroAddress } from "viem";
import { describe, expect, it, vi } from "vitest";
import multiSendCallOnlyAbi from "../abis/MultiSendCallOnly.json";
import { type Transaction, TransactionType } from "../context/types";
import { encodeMultiSend } from "./multisend";
import {
  buildSafeTransaction,
  executionFailed,
  nonceWarning,
  prepareSafeTransaction,
  type SafeTxSettings,
  safeTransactionToJson,
} from "./safeTransaction";
import { SafeOperation } from "./utils";

const address = (seed: string) => getAddress(keccak256(toHex(seed)).slice(0, 42));
const MULTI_SEND = address("multisend");

const action = (seed: string, value = "0", data: `0x${string}` = "0x"): Transaction => ({
  type: TransactionType.CONTRACT_CALL,
  groupName: "Test",
  actionName: seed,
  to: address(seed),
  value,
  data,
});

const settings: SafeTxSettings = {
  nonce: 7n,
  safeTxGas: 1n,
  baseGas: 2n,
  gasPrice: 3n,
  gasToken: zeroAddress,
  refundReceiver: address("refund"),
};

describe("buildSafeTransaction", () => {
  it("calls a single action directly and keeps the settings", () => {
    const only = action("a", "5", "0xabcd");
    expect(buildSafeTransaction([only], settings, MULTI_SEND)).toEqual({
      to: only.to,
      value: 5n,
      data: "0xabcd",
      operation: SafeOperation.CALL,
      ...settings,
    });
  });

  it("delegatecalls MultiSendCallOnly for a batch, encoding every action in order", () => {
    const batch = [action("a", "1"), action("b", "0", "0x1234")];
    const safeTx = buildSafeTransaction(batch, settings, MULTI_SEND);

    expect(safeTx).toMatchObject({ to: MULTI_SEND, value: 0n, operation: SafeOperation.DELEGATE_CALL, nonce: 7n });
    const { args } = decodeFunctionData({ abi: multiSendCallOnlyAbi, data: safeTx.data });
    expect(args?.[0]).toBe(
      encodeMultiSend(
        batch.map((tx) => ({ to: tx.to, value: BigInt(tx.value), data: tx.data, operation: SafeOperation.CALL })),
      ),
    );
  });

  it("rejects an empty batch", () => {
    expect(() => buildSafeTransaction([], settings, MULTI_SEND)).toThrow("No actions");
  });

  it("rejects a batch when no MultiSendCallOnly address is known", () => {
    expect(() => buildSafeTransaction([action("a"), action("b")], settings, undefined)).toThrow("MultiSendCallOnly");
  });
});

vi.mock("@wagmi/core", () => ({ getBytecode: vi.fn(), readContract: vi.fn(async () => "0xhash") }));
vi.mock("../wagmi", () => ({ config: {} }));

describe("prepareSafeTransaction", () => {
  const safe = address("safe");

  it("refuses a batch when MultiSendCallOnly has no code on the network", async () => {
    vi.mocked(getBytecode).mockResolvedValueOnce(undefined);
    await expect(prepareSafeTransaction(safe, [action("a"), action("b")], settings, MULTI_SEND)).rejects.toThrow(
      "not deployed",
    );
    expect(readContract).not.toHaveBeenCalled();
  });

  it("hashes a batch when MultiSendCallOnly is deployed", async () => {
    vi.mocked(getBytecode).mockResolvedValueOnce("0x6080");
    const { safeTxHash } = await prepareSafeTransaction(safe, [action("a"), action("b")], settings, MULTI_SEND);
    expect(safeTxHash).toBe("0xhash");
    expect(getBytecode).toHaveBeenLastCalledWith({}, { address: MULTI_SEND });
  });

  it("does not look up code for a single direct call", async () => {
    vi.mocked(getBytecode).mockClear();
    await prepareSafeTransaction(safe, [action("a")], settings, undefined);
    expect(getBytecode).not.toHaveBeenCalled();
  });
});

describe("buildSafeTransaction nonce", () => {
  it("keeps a chosen nonce below the on-chain one instead of replacing it", () => {
    expect(buildSafeTransaction([action("a")], { ...settings, nonce: 2n }, undefined).nonce).toBe(2n);
  });
});

describe("nonceWarning", () => {
  it("warns only when the chosen nonce is below the on-chain nonce", () => {
    expect(nonceWarning(4n, 5n)).toContain("below the Safe's current nonce 5");
    expect(nonceWarning(5n, 5n)).toBeUndefined();
    expect(nonceWarning(9n, 5n)).toBeUndefined();
  });

  it("stays quiet while the on-chain nonce is unknown", () => {
    expect(nonceWarning(0n, undefined)).toBeUndefined();
  });
});

describe("safeTransactionToJson", () => {
  it("keeps every Safe transaction field, with large numbers as exact decimal strings", () => {
    const tx = { ...buildSafeTransaction([action("a", "123456789012345678901234567890")], settings, MULTI_SEND) };
    const hash = keccak256(toHex("hash"));
    const parsed = JSON.parse(safeTransactionToJson(tx, hash));

    expect(parsed).toEqual({
      to: tx.to,
      value: "123456789012345678901234567890",
      data: "0x",
      operation: SafeOperation.CALL,
      safeTxGas: "1",
      baseGas: "2",
      gasPrice: "3",
      gasToken: zeroAddress,
      refundReceiver: settings.refundReceiver,
      nonce: "7",
      safeTransactionHash: hash,
    });
  });
});

describe("executionFailed", () => {
  const SAFE_TX_HASH = keccak256(toHex("safe tx"));
  const OTHER_HASH = keccak256(toHex("other"));
  const failure = toEventSelector("ExecutionFailure(bytes32,uint256)");
  const success = toEventSelector("ExecutionSuccess(bytes32,uint256)");
  const SAFE = address("safe");
  const log = (topics: [`0x${string}`, ...`0x${string}`[]], data: `0x${string}` = "0x", from = SAFE) => ({
    address: from,
    topics,
    data,
  });
  const receipt = (logs: ReturnType<typeof log>[], status: "success" | "reverted" = "success") => ({
    status,
    to: SAFE,
    logs,
  });

  it("is false for ExecutionSuccess", () => {
    expect(executionFailed(receipt([log([success, SAFE_TX_HASH])]), SAFE_TX_HASH)).toBe(false);
  });

  it("finds ExecutionFailure with txHash indexed (v1.4.1+) or in data (v1.3.0)", () => {
    expect(executionFailed(receipt([log([failure, SAFE_TX_HASH])]), SAFE_TX_HASH)).toBe(true);
    expect(executionFailed(receipt([log([failure], `${SAFE_TX_HASH}${"0".repeat(64)}`)]), SAFE_TX_HASH)).toBe(true);
  });

  it("ignores ExecutionFailure of another Safe transaction", () => {
    expect(executionFailed(receipt([log([failure, OTHER_HASH])]), SAFE_TX_HASH)).toBe(false);
  });

  it("ignores ExecutionFailure emitted by another contract", () => {
    expect(executionFailed(receipt([log([failure, SAFE_TX_HASH], "0x", address("other"))]), SAFE_TX_HASH)).toBe(false);
  });

  it("is true for a reverted receipt", () => {
    expect(executionFailed(receipt([], "reverted"), SAFE_TX_HASH)).toBe(true);
  });
});

import { getBytecode } from "@wagmi/core";
import { type Address, encodeFunctionData, getAddress, keccak256, toHex, zeroAddress } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import safeAbi from "../abis/Safe.json";
import { type Transaction, TransactionType } from "../context/types";
import { assertSettingsAreContracts } from "./safeSettings";

vi.mock("@wagmi/core", () => ({ getBytecode: vi.fn() }));
vi.mock("../wagmi", () => ({ config: {} }));

const address = (seed: string) => getAddress(keccak256(toHex(seed)).slice(0, 42));
const action = (seed: string, value = "0", data: `0x${string}` = "0x"): Transaction => ({
  type: TransactionType.CONTRACT_CALL,
  groupName: "Test",
  actionName: seed,
  to: address(seed),
  value,
  data,
});

describe("assertSettingsAreContracts", () => {
  const safe = address("safe");
  const setting = (functionName: string, target: Address): Transaction => ({
    ...action(functionName, "0", encodeFunctionData({ abi: safeAbi, functionName, args: [target] })),
    to: safe,
  });
  const check = (...transactions: Transaction[]) => assertSettingsAreContracts(safe, transactions);

  beforeEach(() => {
    vi.mocked(getBytecode).mockReset();
    vi.mocked(getBytecode).mockImplementation(async (_, { address: target }) =>
      target.toLowerCase() === address("eoa").toLowerCase() ? undefined : "0x6080",
    );
  });

  it.each(["enableModule", "setGuard", "setFallbackHandler"])(
    "refuses %s with an address without code",
    async (name) => {
      await expect(check(setting(name, address("eoa")))).rejects.toThrow("is not a contract");
      await expect(check(setting(name, address("contract")))).resolves.toBeUndefined();
    },
  );

  it("refuses it anywhere in a batch of settings and plain transfers", async () => {
    await expect(check(action("a", "1"), setting("setGuard", address("eoa")))).rejects.toThrow("The guard");
  });

  it("allows the zero address only where it removes the setting", async () => {
    vi.mocked(getBytecode).mockResolvedValue(undefined);
    await expect(check(setting("setGuard", zeroAddress))).resolves.toBeUndefined();
    await expect(check(setting("setFallbackHandler", zeroAddress))).resolves.toBeUndefined();
    await expect(check(setting("enableModule", zeroAddress))).rejects.toThrow("The module");
  });

  it("allows a module that an earlier call in the batch may deploy", async () => {
    await expect(
      check(action("factory", "0", "0x1234"), setting("enableModule", address("eoa"))),
    ).resolves.toBeUndefined();
  });

  it("ignores the same call sent to another contract", async () => {
    await expect(check({ ...setting("setGuard", address("eoa")), to: address("other") })).resolves.toBeUndefined();
  });
});

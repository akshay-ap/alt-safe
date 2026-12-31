import { getAddress, keccak256, toHex } from "viem";
import { beforeEach, describe, expect, it } from "vitest";
import { createBackup, restoreBackup } from "./backup";

const address = (seed: string) => getAddress(keccak256(toHex(seed)).slice(0, 42));
const save = (key: string, value: unknown) => localStorage.setItem(`alt_wallet.${key}`, JSON.stringify(value));
const load = (key: string) => JSON.parse(localStorage.getItem(`alt_wallet.${key}`) ?? "null");

const safe = { address: address("safe"), chainIds: [1], name: "Treasury", labels: ["dao"] };
const contact = { address: address("alice"), name: "Alice", chainId: 1 };
const action = { to: address("to"), value: "1", data: "0x", actionName: "Send" };
const draft = { id: "d1", name: "Payroll", safeAccount: safe.address, chainId: 1, transactions: [action] };
const executed = {
  safeAccount: safe.address,
  transactionHash: keccak256(toHex("tx")),
  safeTransactionParams: { nonce: { __type: "bigint", value: "5" } },
};
const file = (lists: object) => JSON.stringify({ app: "alt-safe", version: 1, ...lists });

describe("app data backup", () => {
  beforeEach(() => localStorage.clear());

  it("restores every list exactly in an empty browser and leaves RPC URLs out", () => {
    save("safeAccounts", [safe]);
    save("addressBook", [contact]);
    save("draft_transactions", [draft]);
    save("safeTransactions", [executed]);
    save("rpcUrls", { 1: "https://rpc.example/secret-key" });
    const backup = createBackup();
    expect(backup).not.toContain("secret-key");

    localStorage.clear();
    expect(restoreBackup(backup)).toBe("Added: Safes 1, contacts 1, drafts 1, history entries 1.");
    expect(load("safeAccounts")).toEqual([safe]);
    expect(load("addressBook")).toEqual([contact]);
    expect(load("draft_transactions")).toEqual([draft]);
    expect(load("safeTransactions")).toEqual([executed]);
  });

  it("keeps what is already saved and joins the networks of a Safe", () => {
    save("safeAccounts", [{ ...safe, name: "Mine" }]);
    save("addressBook", [contact]);
    restoreBackup(
      file({
        safeAccounts: [{ ...safe, address: safe.address.toLowerCase(), chainIds: [1, 10] }],
        addressBook: [
          { ...contact, name: "Mallory" },
          { ...contact, chainId: 10 },
        ],
      }),
    );
    expect(load("safeAccounts")).toEqual([{ ...safe, name: "Mine", chainIds: [1, 10] }]);
    expect(load("addressBook")).toEqual([contact, { ...contact, chainId: 10 }]);
  });

  it("skips entries that would break the app", () => {
    const summary = restoreBackup(
      file({
        safeAccounts: [
          null,
          { address: "0x123", chainIds: [1] },
          { address: safe.address },
          { ...safe, labels: {} },
          safe,
        ],
        draft_transactions: [{ ...draft, transactions: [{ ...action, value: "0.5" }] }],
      }),
    );
    expect(summary).toContain("Damaged entries skipped: 5.");
    expect(load("safeAccounts")).toEqual([safe]);
    expect(load("draft_transactions")).toEqual([]);
  });

  it("changes nothing when the file or the saved data can't be read", () => {
    save("draft_transactions", { broken: true });
    for (const text of ["not json", "null", "[]", '{"app":"alt-safe","version":2}', file({ safeAccounts: [safe] })])
      expect(() => restoreBackup(text)).toThrow();
    expect(load("safeAccounts")).toBeNull();
    expect(load("draft_transactions")).toEqual({ broken: true });
  });
});

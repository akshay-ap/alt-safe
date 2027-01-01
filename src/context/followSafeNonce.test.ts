import { readContract } from "@wagmi/core";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SafeTransactionParams } from "../utils/utils";
import { CreateTransactionProvider, useCreateTransactionContext } from "./CreateTransactionContext";

vi.mock("@wagmi/core", () => ({ readContract: vi.fn() }));
vi.mock("wagmi", () => ({ useChainId: () => 1 }));
vi.mock("../wagmi", () => ({ config: {} }));
vi.mock("./WalletContext", () => ({ useSafeWalletContext: () => ({ safeAccount: "0x1" }) }));

let context: ReturnType<typeof useCreateTransactionContext>;
const Probe = () => {
  context = useCreateTransactionContext();
  return null;
};

describe("following the Safe's nonce while a batch is open", () => {
  let root: Root;
  const nextPoll = () => act(() => vi.advanceTimersByTimeAsync(15_000));

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(readContract).mockReset().mockResolvedValueOnce(5n).mockResolvedValue(6n);
    root = createRoot(document.createElement("div"));
    await act(async () => root.render(createElement(CreateTransactionProvider, null, createElement(Probe))));
    expect(context).toMatchObject({ nonce: 5n, onChainNonce: 5n });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("moves an untouched nonce along", async () => {
    await nextPoll();
    expect(context).toMatchObject({ nonce: 6n, onChainNonce: 6n });
  });

  it("keeps a nonce the user chose", async () => {
    await act(async () => context.setNonce(9n));
    await nextPoll();
    expect(context).toMatchObject({ nonce: 9n, onChainNonce: 6n });
  });

  it("keeps the nonce of a transaction that is already built", async () => {
    await act(async () => context.setSafeTransaction({ nonce: 5n } as SafeTransactionParams));
    await nextPoll();
    expect(context).toMatchObject({ nonce: 5n, onChainNonce: 6n });
  });

  it("ignores a lower nonce and a failed read, then catches up", async () => {
    vi.mocked(readContract).mockResolvedValueOnce(4n).mockRejectedValueOnce(new Error("rate limited"));
    await nextPoll();
    await nextPoll();
    expect(context).toMatchObject({ nonce: 5n, onChainNonce: 5n, error: undefined });
    await nextPoll();
    expect(context).toMatchObject({ nonce: 6n, onChainNonce: 6n });
  });
});

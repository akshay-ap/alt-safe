import { readContract } from "@wagmi/core";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("Safe nonce loading", () => {
  let root: Root;
  const nextRetry = () => act(() => vi.advanceTimersByTimeAsync(10_000));

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(readContract).mockReset().mockRejectedValueOnce(new Error("rate limited")).mockResolvedValue(5n);
    root = createRoot(document.createElement("div"));
    await act(async () => root.render(createElement(CreateTransactionProvider, null, createElement(Probe))));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("retries a failed read and clears its error", async () => {
    expect(context.onChainNonce).toBeUndefined();
    expect(context.error).toMatch(/Could not read the Safe's nonce/);

    await nextRetry();
    expect(context).toMatchObject({ nonce: 5n, onChainNonce: 5n, error: undefined });

    await nextRetry();
    expect(readContract).toHaveBeenCalledTimes(2);
  });

  it("keeps a nonce chosen, and another error shown, while the read was failing", async () => {
    await act(async () => {
      context.setNonce(7n);
      context.setError("Another error");
    });
    await nextRetry();
    expect(context).toMatchObject({ nonce: 7n, onChainNonce: 5n, error: "Another error" });
  });
});

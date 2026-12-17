import { expect, it } from "vitest";
import { clearAppData } from "./appData";

it("removes app, wagmi and Coinbase SDK keys and keeps other apps' keys", () => {
  const removed = [
    "alt_wallet.safeAccounts",
    "alt_wallet.rpcUrls",
    "openDraftId",
    "wagmi.store",
    "-CBWSDK:SCWStateManager:accounts",
    "-walletlink:https://www.walletlink.org:session:id",
  ];
  const kept = ["other-app.settings", "openDraftIdBackup", "my-wagmi.store"];
  for (const key of [...removed, ...kept]) localStorage.setItem(key, "1");
  clearAppData();
  expect(Object.keys(localStorage).sort()).toEqual([...kept].sort());
});

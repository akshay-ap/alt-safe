import { getBytecode } from "@wagmi/core";
import { type Address, isAddressEqual, slice, toFunctionSelector, zeroAddress } from "viem";
import type { Transaction } from "../context/types";
import { config } from "../wagmi";

const ADDRESS_SETTINGS: Record<string, { label: string; removable: boolean }> = {
  [toFunctionSelector("enableModule(address)")]: { label: "module", removable: false },
  [toFunctionSelector("setGuard(address)")]: { label: "guard", removable: true },
  [toFunctionSelector("setFallbackHandler(address)")]: { label: "fallback handler", removable: true },
};

/** Safe v1.3.0 accepts a guard without code and then reverts every transaction, so nothing can undo it. */
export const assertSettingsAreContracts = async (safeAccount: Address, transactions: Transaction[]) => {
  for (const { to, data } of transactions) {
    if (!isAddressEqual(to, safeAccount)) {
      // shortcut: a call can deploy the contract that a later action sets, so what follows it is not checked; simulate the batch to close this.
      if (data !== "0x") return;
      continue;
    }
    const setting = ADDRESS_SETTINGS[data.slice(0, 10).toLowerCase()];
    if (!setting) continue;
    const target = slice(data, 16, 36);
    if (setting.removable && isAddressEqual(target, zeroAddress)) continue;
    if (!(await getBytecode(config, { address: target })))
      throw new Error(
        `The ${setting.label} ${target} is not a contract on this network. Remove that action to continue.`,
      );
  }
};

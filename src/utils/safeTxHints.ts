import { type Address, formatUnits, zeroAddress } from "viem";
import { SafeOperation, type SafeTransactionParams } from "./utils";

export type SafeTxHint = { text: string; isWarning?: boolean };

const isUint = (value: unknown) => /^\d+$/.test(String(value));
const isSame = (a: string, b: string | undefined) => a.toLowerCase() === b?.toLowerCase();

const operationHint = (tx: SafeTransactionParams, multiSendCallOnly: Address | undefined): SafeTxHint | undefined => {
  // Number reads an imported or typed "0x1" the way the hash encoder does, so it can't dodge the warning.
  switch (Number(tx.operation)) {
    case SafeOperation.CALL:
      return { text: "Call" };
    case SafeOperation.DELEGATE_CALL:
      return isSame(tx.to, multiSendCallOnly)
        ? { text: "Delegatecall to MultiSendCallOnly, used for batches" }
        : { text: "Delegatecall: the target's code runs as the Safe and can take it over", isWarning: true };
  }
};

/**
 * What the raw numbers and addresses of a Safe transaction mean, for the fields where that isn't obvious.
 * Fields may hold half-typed text on the Approve transaction page; those get no hint.
 */
export const describeSafeTx = (
  tx: SafeTransactionParams,
  nativeCurrency: { symbol: string; decimals: number },
  multiSendCallOnly: Address | undefined,
): Partial<Record<keyof SafeTransactionParams, SafeTxHint>> => {
  const hints = {
    value: isUint(tx.value)
      ? { text: `${formatUnits(BigInt(tx.value), nativeCurrency.decimals)} ${nativeCurrency.symbol}` }
      : undefined,
    operation: operationHint(tx, multiSendCallOnly),
  };
  if (!isUint(tx.gasPrice)) return hints;
  if (BigInt(tx.gasPrice) === 0n) return { ...hints, gasPrice: { text: "0: no gas refund" } };
  return {
    ...hints,
    gasPrice: { text: "The Safe pays a gas refund", isWarning: true },
    gasToken: isSame(tx.gasToken, zeroAddress) ? { text: `Refund paid in ${nativeCurrency.symbol}` } : undefined,
    refundReceiver: isSame(tx.refundReceiver, zeroAddress)
      ? { text: "Refund goes to the account that executes" }
      : { text: "Refund goes to this address", isWarning: true },
  };
};

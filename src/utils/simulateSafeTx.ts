import {
  type Address,
  decodeErrorResult,
  encodeAbiParameters,
  type Hex,
  keccak256,
  type PublicClient,
  toHex,
} from "viem";
import safeAbi from "../abis/Safe.json";
import type { SafeTransactionParams } from "./utils";

// Stands in for an enabled module, only inside the simulated call. Nobody holds a key for it.
const SIMULATOR: Address = "0x5afe000000000000000000000000000000000001";
const MODULES_SLOT = 1n;

const revertReason = (data: Hex): string | undefined => {
  try {
    const { errorName, args } = decodeErrorResult({ data });
    return errorName === "Error" ? (args?.[0] as string) : undefined;
  } catch {
    return undefined; // no revert data, or a custom error of the called contract
  }
};

/**
 * Runs a Safe transaction's call from the Safe without any signature: eth_call pretends a module is enabled and
 * executes through it. Rejects when the node can't simulate, which says nothing about the transaction.
 */
export const simulateSafeTx = async (
  client: PublicClient,
  safe: Address,
  { to, value, data, operation }: Pick<SafeTransactionParams, "to" | "value" | "data" | "operation">,
): Promise<{ success: boolean; reason?: string }> => {
  const slot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [SIMULATOR, MODULES_SLOT]));
  const [success, returnData] = (await client.readContract({
    address: safe,
    abi: safeAbi,
    functionName: "execTransactionFromModuleReturnData",
    args: [to, value, data, operation],
    account: SIMULATOR,
    stateOverride: [{ address: safe, stateDiff: [{ slot, value: toHex(1n, { size: 32 }) }] }],
  })) as [boolean, Hex];
  return success ? { success } : { success, reason: revertReason(returnData) };
};

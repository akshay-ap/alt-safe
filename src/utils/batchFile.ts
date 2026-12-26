import { type AbiFunction, encodeFunctionData, getAddress, isAddress, maxUint256, toFunctionSelector } from "viem";
import { type Transaction, TransactionType } from "../context/types";
import { parseFunctionArg } from "./functionArgs";

export type BatchFileResult = { ok: true; transactions: Transaction[] } | { ok: false; error: string };

type ContractMethod = Pick<AbiFunction, "name" | "inputs">;

// Methods the format uses for a plain transfer: Solidity's two unnamed functions, and Tally's `transfer` without inputs.
const PLAIN_TRANSFERS = ["receive", "fallback", "transfer"];

const parseValue = (raw: unknown): string => {
  const isWhole = typeof raw === "number" ? Number.isSafeInteger(raw) : typeof raw === "string" && /^\d+$/.test(raw);
  if (!isWhole || BigInt(raw as string) < 0n || BigInt(raw as string) > maxUint256) {
    throw new Error("the value must be a whole number of wei");
  }
  return String(raw);
};

/** The call data, and the function it is proven to call. */
const parseCall = (
  data: unknown,
  method: ContractMethod | undefined,
  values: Record<string, unknown> | undefined,
): { data: `0x${string}`; functionName?: string } => {
  if (method && (typeof method.name !== "string" || !Array.isArray(method.inputs))) {
    throw new Error("the contract method is malformed");
  }
  const abi = method && ({ type: "function", stateMutability: "payable", outputs: [], ...method } as AbiFunction);
  const isPlainTransfer = !abi || (abi.inputs.length === 0 && PLAIN_TRANSFERS.includes(abi.name));

  if (data) {
    if (typeof data !== "string" || !/^0x([0-9a-fA-F]{2})*$/.test(data)) throw new Error("the data is not valid hex");
    if (isPlainTransfer) return { data: data as `0x${string}` };
    // The method name becomes the title of the action, so it must be the function that is really called.
    if (toFunctionSelector(abi) !== data.slice(0, 10).toLowerCase()) {
      throw new Error(`the data does not call ${abi.name}`);
    }
    return { data: data as `0x${string}`, functionName: abi.name };
  }
  if (isPlainTransfer) return { data: "0x" };
  // Values are keyed by input name, so inputs that share a name would silently share one value.
  if (new Set(abi.inputs.map((input) => input.name ?? "")).size !== abi.inputs.length) {
    throw new Error(`${abi.name} has inputs without a unique name, so its data can't be encoded`);
  }
  const args = abi.inputs.map((input) => parseFunctionArg(input, values?.[input.name ?? ""]));
  return { data: encodeFunctionData({ abi: [abi], functionName: abi.name, args }), functionName: abi.name };
};

const parseTransaction = (tx: any): Transaction => {
  if (typeof tx?.to !== "string" || !isAddress(tx.to)) throw new Error("the target is not a valid address");
  if (Number(tx.operation ?? 0) !== 0) throw new Error("delegate calls are not supported");
  const { data, functionName } = parseCall(
    tx.data,
    tx.contractMethod ?? undefined,
    tx.contractInputsValues ?? undefined,
  );
  const isTransfer = data === "0x";
  return {
    type: isTransfer ? TransactionType.ETH_TRANSFER : TransactionType.CONTRACT_CALL,
    groupName: "Batch file",
    actionName: isTransfer ? "Native transfer" : (functionName ?? "Contract call"),
    to: getAddress(tx.to),
    value: parseValue(tx.value),
    data,
  };
};

/** Reads a batch exported by Safe's Transaction Builder. One bad transaction refuses the whole file. */
export const parseBatchFile = (text: string, chainId: number): BatchFileResult => {
  let file: any;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  if (!Array.isArray(file?.transactions) || file.transactions.length === 0) {
    return {
      ok: false,
      error: "This file has no transactions. Choose a batch exported by Safe's Transaction Builder.",
    };
  }
  if (String(file.chainId) !== String(chainId)) {
    return {
      ok: false,
      error: `This batch is for chain ID ${file.chainId ?? "unknown"}. The selected network is ${chainId}.`,
    };
  }

  const transactions: Transaction[] = [];
  for (const [index, tx] of file.transactions.entries()) {
    try {
      transactions.push(parseTransaction(tx));
    } catch (err) {
      const reason = (err as { shortMessage?: string }).shortMessage ?? (err as Error).message;
      return { ok: false, error: `Nothing was added. Transaction ${index + 1}: ${reason}` };
    }
  }
  return { ok: true, transactions };
};

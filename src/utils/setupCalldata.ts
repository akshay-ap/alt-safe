import { type Address, decodeFunctionData, type Hex } from "viem";
import safeAbi from "../abis/Safe.json";
import safeModuleSetupAbi from "../abis/SafeModuleSetup.json";

export type SetupField = { label: string; value: string } | { label: string; addresses: Address[] };

const describeSetupCall = (data: Hex): SetupField => {
  if (data === "0x") return { label: "Setup call data", value: "None" };
  try {
    const { args } = decodeFunctionData({ abi: safeModuleSetupAbi, data });
    return { label: "Modules to enable", addresses: args?.[0] as Address[] };
  } catch {
    return { label: "Setup call data", value: data };
  }
};

/** The arguments of a Safe's `setup` call, labelled. Throws on any other calldata. */
export const describeSetup = (initData: Hex): SetupField[] => {
  const { functionName, args } = decodeFunctionData({ abi: safeAbi, data: initData });
  if (functionName !== "setup") throw new Error(`Expected a setup call, got ${functionName}`);
  const [owners, threshold, to, data, fallbackHandler, paymentToken, payment, paymentReceiver] = args as unknown as [
    Address[],
    bigint,
    Address,
    Hex,
    Address,
    Address,
    bigint,
    Address,
  ];
  return [
    { label: "Owners", addresses: owners },
    { label: "Required signatures", value: `${threshold} of ${owners.length}` },
    { label: "Setup contract (delegatecall)", addresses: [to] },
    describeSetupCall(data),
    { label: "Fallback handler", addresses: [fallbackHandler] },
    { label: "Payment token", addresses: [paymentToken] },
    { label: "Payment", value: payment.toString() },
    { label: "Payment receiver", addresses: [paymentReceiver] },
  ];
};

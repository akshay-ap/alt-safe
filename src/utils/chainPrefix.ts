import { getChainId } from "@wagmi/core";
import { isAddress } from "viem";
import { config } from "../wagmi";

/** EIP-3770 short names, from https://github.com/ethereum-lists/chains. */
export const _CHAIN_SHORT_NAMES: Record<number, string> = {
  1: "eth",
  10: "oeth",
  100: "gno",
  480: "wc",
  4801: "wcsep",
  8453: "base",
  42161: "arb1",
  43114: "avax",
  59141: "linea-sepolia",
  59144: "linea",
  81457: "blastmainnet",
  84532: "basesep",
  11155111: "sep",
  11155420: "opsep",
  168587773: "blastsepolia",
};

/**
 * Turns `eth:0x…`, as Safe{Wallet} copies addresses, into `0x…`. Another network's prefix is kept, so the field stays
 * invalid: the same address can belong to someone else there.
 */
export const dropChainPrefix = (value: string, chainId: number = getChainId(config)): string => {
  const shortName = _CHAIN_SHORT_NAMES[chainId];
  const text = value.trim();
  if (!shortName || !text.startsWith(`${shortName}:`)) return value;
  const address = text.slice(shortName.length + 1);
  return isAddress(address) ? address : value;
};

import { createConfig, switchChain } from "@wagmi/core";
import type { Transport } from "viem";
import {
  arbitrum,
  avalanche,
  base,
  baseSepolia,
  blast,
  blastSepolia,
  type Chain,
  gnosis,
  hardhat,
  linea,
  lineaSepolia,
  mainnet,
  optimism,
  optimismSepolia,
  sepolia,
  worldchain,
  worldchainSepolia,
} from "wagmi/chains";
import { coinbaseWallet, injected } from "wagmi/connectors";
import { chainRpcTransport } from "./rpc/transport";

// The first chain is wagmi's default before a wallet connects, so it must be a public network.
export const supportedChains = [
  mainnet,
  arbitrum,
  avalanche,
  base,
  baseSepolia,
  blast,
  blastSepolia,
  gnosis,
  linea,
  lineaSepolia,
  optimism,
  optimismSepolia,
  sepolia,
  worldchain,
  worldchainSepolia,
  // The local Hardhat node only exists while developing.
  ...(import.meta.env.DEV ? [hardhat] : []),
] as const satisfies readonly [Chain, ...Chain[]];

type SupportedChainId = (typeof supportedChains)[number]["id"];

const transports = Object.fromEntries(
  supportedChains.map((chain) => [chain.id, chainRpcTransport(chain.id)]),
) as Record<SupportedChainId, Transport>;

// Read before createConfig, which writes the store as soon as it is created.
const firstVisit = !localStorage.getItem("wagmi.store");

export const config = createConfig({
  chains: supportedChains,
  // TODO: Walletconnect support walletConnect({ projectId: <project id> })
  connectors: [injected(), coinbaseWallet()],
  transports,
});

// First visit: open on the wallet's network instead of mainnet. Reading eth_chainId needs no connection;
// switchChain without a connection only moves the app, and rejects chains the app doesn't support.
if (firstVisit) {
  config.connectors
    .find((connector) => connector.id === "injected")
    ?.getChainId()
    .then((chainId) => switchChain(config, { chainId: chainId as SupportedChainId }))
    .catch(() => {});
}

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}

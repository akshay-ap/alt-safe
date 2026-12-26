import type React from "react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { type Address, isAddress, isAddressEqual, zeroAddress } from "viem"; // Import viem library for validation
import { createStorage, useAccount, usePublicClient } from "wagmi";
import { type FEATURES, STORAGE_KEY, WALLET_STORAGE_KEY } from "../constants";
import { useRpcUrl } from "../rpc/useRpcUrl";
import { DEFAULT_SAFE_VERSION, getSafeDeployment, type SafeDeployment } from "../safe-contracts/addresses/addresses";
import { fetchStorageData, type SafeStorage } from "../utils/storageReader";
import type { SafeTransactionParams } from "../utils/utils";
import trnasctionBuilderSpec from "./TransactionSpecs";
import type { TransactionGroupSpec } from "./types";

export type SafeTransactionInfo = {
  safeAccount: Address;
  chainId: number | undefined;
  safeTransactionParams: SafeTransactionParams;
  transactionHash: `0x${string}` | undefined;
  status: string | undefined;
  blockNumber: bigint | undefined;
  blockHash: `0x${string}` | undefined;
};

interface WalletContextType {
  safeAccount: Address | undefined;
  setSafeAccount: (account: Address) => void;
  features: FEATURES[];
  loading: boolean;
  safeStorage: SafeStorage | undefined;
  accountCode: string | undefined;
  /** Set when the selected Safe could not be read on the current network. */
  storageError: string | undefined;
  loadStorage: (account: Address) => Promise<void>;
  /** Default-version contract addresses for the connected chain. */
  safeDeployment: SafeDeployment | undefined;
  tokenList: TokenList[];
  setTokenList: (list: TokenList[]) => void;
  storage: any;
  txBuilderSpec: TransactionGroupSpec[];
}

export type TokenList = {
  safeAccount: Address;
  erc20Tokens: { address: Address; chainID: number }[];
  nfts: { address: Address; chainID: number }[];
};

// Create the context
export const WalletContext = createContext<WalletContextType | undefined>(undefined);

// Create a provider component
export const WalletProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const account = useAccount();
  const publicClient = usePublicClient();
  const [safeAccount, setSafeAccount] = useState<Address>();
  const [features] = useState<FEATURES[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [safeStorage, setSafeStorage] = useState<SafeStorage>();
  const [accountCode, setAccountCode] = useState<string>();
  // Stable across renders so effects that depend on it do not re-run every time.
  const [storage] = useState(() => createStorage({ key: WALLET_STORAGE_KEY, storage: localStorage }));
  const [tokenList, setTokenList] = useState<TokenList[]>([]);
  const [txBuilderSpec, _setTxBuilderSpec] = useState<TransactionGroupSpec[]>(trnasctionBuilderSpec);

  const safeDeployment = useMemo(
    () => (account.chainId === undefined ? undefined : getSafeDeployment(DEFAULT_SAFE_VERSION, account.chainId)),
    [account.chainId],
  );

  const [storageError, setStorageError] = useState<string>();
  // Saving a new RPC URL keeps the same client object, so reload on the URL itself.
  const rpcUrl = useRpcUrl(publicClient?.chain.id);
  const latestLoad = useRef(0);

  const loadStorage = useCallback(
    async (accountAddress: Address) => {
      if (!publicClient) return;
      const load = ++latestLoad.current;
      setAccountCode(undefined);
      setSafeStorage(undefined);
      setStorageError(undefined);
      if (!isAddress(accountAddress)) return;
      setLoading(true);
      try {
        const { storage, accountCode } = await fetchStorageData(accountAddress, publicClient as any);
        if (load !== latestLoad.current) return;
        setAccountCode(accountCode);
        setSafeStorage(storage);
      } catch (e) {
        if (load !== latestLoad.current) return;
        console.warn(`Unable to load storage for safe [${accountAddress}]`, e);
        setStorageError(
          "This Safe could not be read on the current network. It may not be deployed here, or the RPC is unreachable.",
        );
      } finally {
        if (load === latestLoad.current) setLoading(false);
      }
    },
    [publicClient],
  );

  useEffect(() => {
    if (safeAccount && !isAddressEqual(safeAccount, zeroAddress)) loadStorage(safeAccount);
  }, [safeAccount, loadStorage, rpcUrl]);

  useEffect(() => {
    (async () => {
      const lastSelectedSafeAccount = (await storage.getItem(STORAGE_KEY.LAST_SELECTED_SAFE_ACCOUNT)) as Address | null;
      if (lastSelectedSafeAccount && isAddress(lastSelectedSafeAccount)) {
        setSafeAccount(lastSelectedSafeAccount);
      }
    })();
  }, [storage]);

  const selectSafeAccount = useCallback(
    (address: Address) => {
      setSafeAccount(address);
      storage.setItem(STORAGE_KEY.LAST_SELECTED_SAFE_ACCOUNT, address);
    },
    [storage],
  );

  const saveTokenList = async (list: TokenList[]) => {
    setTokenList(list);
    await storage.setItem(STORAGE_KEY.TOKEN_LIST, list);
  };

  return (
    <WalletContext.Provider
      value={{
        loadStorage,
        safeStorage,
        accountCode,
        storageError,
        loading,
        features,
        safeAccount,
        setSafeAccount: selectSafeAccount,
        safeDeployment,
        tokenList,
        setTokenList: saveTokenList,
        storage,
        txBuilderSpec,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

// Custom Hook to Access Context
export const useSafeWalletContext = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useSafeWalletContext must be used within a WalletProvider");
  }
  return context;
};

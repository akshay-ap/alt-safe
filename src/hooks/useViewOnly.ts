import { isAddressEqual } from "viem";
import { useAccount } from "wagmi";
import { useSafeWalletContext } from "../context/WalletContext";

export const VIEW_ONLY_HINT = "The connected wallet is not an owner of this Safe.";

/** True when the connected wallet is known not to be an owner of the open Safe; false while owners or wallet are unknown. */
export const useViewOnly = (): boolean => {
  const { address } = useAccount();
  const owners = useSafeWalletContext().safeStorage?.owners;
  return !!address && !!owners && !owners.some((owner) => isAddressEqual(owner, address));
};

import { Alert } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import type { Address, PublicClient } from "viem";
import { usePublicClient } from "wagmi";
import { useCreateTransactionContext } from "../../../context/CreateTransactionContext";
import { useSafeWalletContext } from "../../../context/WalletContext";
import { explainSafeError } from "../../../utils/safeErrors";
import { simulateSafeTx } from "../../../utils/simulateSafeTx";
import type { SafeTransactionParams } from "../../../utils/utils";

/** Warns before signing when the batch fails against the Safe's current state. Silent if the RPC can't simulate. */
const SimulationWarning: React.FC = () => {
  const client = usePublicClient();
  const { safeAccount } = useSafeWalletContext();
  const { safeTransaction, safeTransactionHash } = useCreateTransactionContext();
  const { data } = useQuery({
    // The hash covers the chain, the Safe and every parameter.
    queryKey: ["simulateSafeTx", safeTransactionHash],
    queryFn: () =>
      simulateSafeTx(client as PublicClient, safeAccount as Address, safeTransaction as SafeTransactionParams),
    enabled: Boolean(client && safeAccount && safeTransaction && safeTransactionHash),
  });

  if (!data || data.success) return null;
  return (
    <Alert severity="warning" sx={{ mt: 1, overflowWrap: "anywhere" }}>
      This transaction would fail if it were executed now
      {data.reason
        ? `: ${explainSafeError(data.reason)}`
        : ". Check the Safe's balances and the inputs of each action."}{" "}
      Sign it only if something else, such as a queued transaction, fixes that first.
    </Alert>
  );
};

export default SimulationWarning;

import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { useEffect, useState } from "react";
import { useWaitForTransactionReceipt } from "wagmi";
import TransactionHash from "../common/TransactionHash";

interface WaitForTransactionDialogProps {
  open: boolean;
  hash: `0x${string}` | undefined;
  /** Called only once the transaction succeeded, never when the user dismisses the dialog. */
  onClose: () => void;
}

const WaitForTransactionDialog: React.FC<WaitForTransactionDialogProps> = ({ open, hash, onClose }) => {
  const [dismissedHash, setDismissedHash] = useState<string>();
  const [replacedHash, setReplacedHash] = useState<string>();
  const { isSuccess, isError } = useWaitForTransactionReceipt({
    hash,
    // A cancelled or changed transaction still resolves, with the receipt of the one that took its nonce.
    onReplaced: ({ reason }) => reason !== "repriced" && setReplacedHash(hash),
  });
  const isReplaced = hash !== undefined && replacedHash === hash;
  const failure = isReplaced
    ? "This transaction was cancelled or replaced in your wallet, so it had no effect."
    : isError
      ? "This transaction reverted, or its result could not be read. Check it in the block explorer."
      : undefined;

  // onClose is a new function on every render, so it is left out of the dependencies.
  useEffect(() => {
    if (isSuccess && !isReplaced) onClose();
  }, [isSuccess, isReplaced]);

  return (
    <Dialog open={open && dismissedHash !== hash}>
      <DialogTitle>{failure ? "Transaction not confirmed" : "Waiting for transaction confirmation"}</DialogTitle>
      <DialogContent>
        {failure && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {failure}
          </Alert>
        )}
        <TransactionHash hash={hash} showExplorer />
        {!failure && <CircularProgress />}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setDismissedHash(hash)}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default WaitForTransactionDialog;

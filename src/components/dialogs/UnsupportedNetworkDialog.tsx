import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from "@mui/material";
import { useAccount, useChainId, useDisconnect, useSwitchChain } from "wagmi";
import { supportedChains } from "../../wagmi";

/**
 * Blocks the page while the wallet is on a network the app doesn't list. wagmi keeps the app on its previous network
 * then, so the user would sign and send on the wallet's network while reading Safe data from another one.
 */
const UnsupportedNetworkDialog: React.FC = () => {
  const { isConnected, chain } = useAccount();
  const appChainId = useChainId();
  const { switchChain, isPending } = useSwitchChain();
  const { disconnect } = useDisconnect();
  const appChain = supportedChains.find((candidate) => candidate.id === appChainId);

  return (
    <Dialog open={isConnected && !chain} maxWidth="xs" fullWidth aria-labelledby="unsupported-network-title">
      <DialogTitle id="unsupported-network-title">Your wallet is on an unsupported network</DialogTitle>
      <DialogContent>
        <DialogContentText>
          ALT Safe is showing {appChain?.name}, but your wallet would sign and send on its own network. Change the
          network here or in your wallet, or disconnect the wallet to keep browsing.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => disconnect()}>Disconnect</Button>
        <Button variant="contained" disabled={isPending} onClick={() => switchChain({ chainId: appChainId })}>
          Switch to {appChain?.name}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default UnsupportedNetworkDialog;

import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemSecondaryAction,
  ListItemText,
  Tooltip,
  Typography,
} from "@mui/material";
import { formatDistanceToNow } from "date-fns";
import { useEffect, useState } from "react";
import { useChainId, useChains } from "wagmi";
import { deleteDraftTransaction, getDraftTransactions, isDraftFor, isSameSafe } from "../../api/api";
import type { SafeTransactionDraft } from "../../context/types";

interface LoadTransactionDialogProps {
  open: boolean;
  onClose: () => void;
  onLoad: (draft: SafeTransactionDraft) => void;
  storage: Storage;
  currentSafeAccount: `0x${string}` | undefined;
}

const LoadTransactionDialog: React.FC<LoadTransactionDialogProps> = ({
  open,
  onClose,
  onLoad,
  storage,
  currentSafeAccount,
}) => {
  const chainId = useChainId();
  const chains = useChains();
  const [drafts, setDrafts] = useState<SafeTransactionDraft[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    // Load drafts when the dialog opens
    (async () => {
      if (open) {
        setLoading(true);
        try {
          const savedDrafts = await getDraftTransactions(storage);
          setDrafts(savedDrafts);
        } catch (err) {
          console.error("Failed to load transaction drafts:", err);
          setError("Failed to load saved drafts");
        } finally {
          setLoading(false);
        }
      }
    })();
  }, [open, storage]);

  const handleDeleteDraft = async (draftId: string, event: React.MouseEvent) => {
    event.stopPropagation();

    try {
      const success = await deleteDraftTransaction(storage, draftId);
      if (success) {
        setDrafts(drafts.filter((draft) => draft.id !== draftId));
      } else {
        setError("Failed to delete draft");
      }
    } catch (err) {
      console.error("Error deleting draft:", err);
      setError("Failed to delete draft");
    }
  };

  const handleLoadDraft = (draft: SafeTransactionDraft) => {
    onLoad(draft);
    onClose();
  };

  const chainName = (id: number) => chains.find((chain) => chain.id === id)?.name ?? `Chain ${id}`;

  // This Safe's drafts from other chains stay visible but can't be loaded here.
  const currentSafeDrafts = drafts.filter((draft) => isSameSafe(draft, currentSafeAccount));
  const otherSafeDrafts = drafts.filter((draft) => !isSameSafe(draft, currentSafeAccount));
  const otherChainHint = (draft: SafeTransactionDraft) =>
    isDraftFor(draft, currentSafeAccount, chainId)
      ? undefined
      : `Saved on ${chainName(draft.chainId ?? 0)}, not the selected network. Switch networks to load it.`;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Load Saved Transaction</DialogTitle>
      <DialogContent>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        ) : drafts.length === 0 ? (
          <Box sx={{ py: 4, textAlign: "center" }}>
            <Typography
              variant="body1"
              sx={{
                color: "text.secondary",
              }}
            >
              No saved transaction drafts found
            </Typography>
          </Box>
        ) : (
          <>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(undefined)}>
                {error}
              </Alert>
            )}

            {currentSafeDrafts.length > 0 && (
              <>
                <Typography variant="subtitle1" gutterBottom sx={{ mt: 1 }}>
                  Current Safe
                </Typography>
                <List sx={{ mb: 2 }}>
                  {currentSafeDrafts.map((draft) => (
                    <TransactionDraftItem
                      key={draft.id}
                      draft={draft}
                      onLoad={handleLoadDraft}
                      onDelete={handleDeleteDraft}
                      chainName={chainName}
                      disabledReason={otherChainHint(draft)}
                    />
                  ))}
                </List>
              </>
            )}

            {otherSafeDrafts.length > 0 && (
              <>
                <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>
                  Other Safes
                </Typography>
                <List>
                  {otherSafeDrafts.map((draft) => (
                    <TransactionDraftItem
                      key={draft.id}
                      draft={draft}
                      onLoad={handleLoadDraft}
                      onDelete={handleDeleteDraft}
                      chainName={chainName}
                      disabledReason="This draft is for a different Safe account."
                    />
                  ))}
                </List>
              </>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

interface TransactionDraftItemProps {
  draft: SafeTransactionDraft;
  onLoad: (draft: SafeTransactionDraft) => void;
  onDelete: (draftId: string, event: React.MouseEvent) => void;
  chainName: (chainId: number) => string;
  /** Why the draft can't be loaded here; undefined when it can. */
  disabledReason?: string;
}

const TransactionDraftItem: React.FC<TransactionDraftItemProps> = ({
  draft,
  onLoad,
  onDelete,
  chainName,
  disabledReason,
}) => {
  // Safely parse the date with error handling
  const getFormattedDate = () => {
    try {
      const date = new Date(draft.updatedAt);

      // Check if date is valid before formatting
      if (Number.isNaN(date.getTime())) {
        throw new Error("Invalid date");
      }

      return formatDistanceToNow(date, { addSuffix: true });
    } catch (error) {
      console.error("Error formatting date:", error);
      return "Unknown date";
    }
  };

  const formattedDate = getFormattedDate();

  return (
    <ListItem disablePadding divider>
      {/* Right padding keeps the text clear of the absolutely positioned icons. */}
      <ListItemButton
        onClick={() => onLoad(draft)}
        disabled={!!disabledReason}
        sx={{ py: 2, pr: disabledReason ? 16 : 12 }}
      >
        <ListItemText
          primary={
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography
                variant="body1"
                sx={{
                  fontWeight: 500,
                }}
              >
                {draft.name}
              </Typography>
              <Chip size="small" label={`${draft.transactions.length} TX`} color="primary" variant="outlined" />
            </Box>
          }
          secondary={
            <>
              <Typography
                component="span"
                variant="body2"
                sx={{
                  color: "text.primary",
                  overflow: "hidden",
                  overflowWrap: "anywhere",
                  // Long batches stop after two lines.
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: 2,
                }}
              >
                {draft.transactions.map((tx) => `${tx.groupName}: ${tx.actionName}`).join(", ")}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: "text.secondary",
                  display: "block",
                }}
              >
                {draft.safeAccount.substring(0, 6)}...
                {draft.safeAccount.substring(38)}
                {draft.chainId ? ` · ${chainName(draft.chainId)}` : " · Network unknown, check before signing"}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: "text.secondary",
                }}
              >
                Last modified: {formattedDate}
              </Typography>
              {disabledReason && (
                <Typography variant="caption" sx={{ color: "warning.main", display: "block" }}>
                  {disabledReason}
                </Typography>
              )}
            </>
          }
        />

        <ListItemSecondaryAction>
          {disabledReason && (
            <Tooltip title={disabledReason}>
              <InfoOutlinedIcon color="warning" fontSize="small" sx={{ mr: 1 }} />
            </Tooltip>
          )}
          <Tooltip title="Load and edit">
            <IconButton
              edge="end"
              onClick={(e) => {
                e.stopPropagation();
                onLoad(draft);
              }}
              disabled={!!disabledReason}
              sx={{ mr: 1 }}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete draft">
            <IconButton edge="end" onClick={(e) => onDelete(draft.id, e)} color="error">
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </ListItemSecondaryAction>
      </ListItemButton>
    </ListItem>
  );
};

export default LoadTransactionDialog;

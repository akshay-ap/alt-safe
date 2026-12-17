import CloseIcon from "@mui/icons-material/Close";
import EditIcon from "@mui/icons-material/Edit";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import type React from "react";
import { useEffect, useState } from "react";
import { isAddressEqual, zeroAddress } from "viem";
import { useAccount } from "wagmi";
import { STORAGE_KEY } from "../constants";
import type { SafeAccount } from "../context/types";
import { useSafeWalletContext } from "../context/WalletContext";
import { notifySavedSafesChanged, useSavedSafe } from "../hooks/useSavedSafe";
import AccountAddress from "./common/AccountAddress";
import ViewSafeStorage from "./common/SafeStorage";
import Title from "./common/Title";

const Settings: React.FC = () => {
  const { safeStorage, loadStorage, safeAccount, storage } = useSafeWalletContext();
  const { isConnected } = useAccount();
  const [editNameOpen, setEditNameOpen] = useState(false);
  const [editLabelsOpen, setEditLabelsOpen] = useState(false);
  const [safeName, setSafeName] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [safeLabels, setSafeLabels] = useState<string[]>([]);
  const [newLabel, setNewLabel] = useState("");

  const saved = useSavedSafe(safeAccount);

  useEffect(() => {
    if (safeAccount && isConnected && !isAddressEqual(safeAccount, zeroAddress)) {
      loadStorage(safeAccount);
    }
  }, [isConnected, safeAccount, loadStorage]);

  useEffect(() => {
    setSafeName(saved?.name || "");
    setSafeLabels(saved?.labels || []);
  }, [saved]);

  const handleSaveNameAndLabels = async (newName?: string, newLabels?: string[]) => {
    if (!safeAccount) return;

    const safeAccounts = (await storage.getItem(STORAGE_KEY.SAFE_ACCOUNTS)) as SafeAccount[];
    if (!safeAccounts) return;

    const updatedAccounts = safeAccounts.map((acc) => {
      if (isAddressEqual(acc.address, safeAccount)) {
        return {
          ...acc,
          name: newName !== undefined ? newName : acc.name,
          labels: newLabels !== undefined ? newLabels : acc.labels,
        };
      }
      return acc;
    });

    await storage.setItem(STORAGE_KEY.SAFE_ACCOUNTS, updatedAccounts);
    notifySavedSafesChanged();

    if (newName !== undefined) setSafeName(newName);
    if (newLabels !== undefined) setSafeLabels(newLabels);
  };

  const saveName = () => {
    handleSaveNameAndLabels(nameDraft);
    setEditNameOpen(false);
  };

  const handleAddLabel = () => {
    if (!newLabel.trim() || safeLabels.includes(newLabel.trim())) {
      return;
    }

    const updatedLabels = [...safeLabels, newLabel.trim()];
    setSafeLabels(updatedLabels);
    handleSaveNameAndLabels(undefined, updatedLabels);
    setNewLabel("");
  };

  const handleRemoveLabel = (labelToRemove: string) => {
    const updatedLabels = safeLabels.filter((label) => label !== labelToRemove);
    setSafeLabels(updatedLabels);
    handleSaveNameAndLabels(undefined, updatedLabels);
  };

  return (
    <Box>
      <Title
        text="Safe settings"
        description="This Safe's local name and labels, and the configuration read from chain. Settings for the whole app are under App settings."
      />

      {!safeAccount || isAddressEqual(safeAccount, zeroAddress) ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          Please connect to a Safe Account to view and manage settings.
        </Alert>
      ) : (
        <Box>
          <Grid container spacing={3}>
            {/* Safe Account Info Section */}
            <Grid size={{ xs: 12, md: 4 }}>
              <Paper elevation={0} variant="outlined" sx={{ p: 3 }}>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    mb: 2,
                  }}
                >
                  <Typography variant="h6">Safe Account</Typography>
                </Box>

                <Divider sx={{ mb: 2 }} />

                <Box sx={{ mb: 3 }}>
                  <Typography
                    variant="body2"
                    gutterBottom
                    sx={{
                      color: "text.secondary",
                    }}
                  >
                    Address
                  </Typography>
                  <AccountAddress address={safeAccount} />
                </Box>

                <Box sx={{ mb: 3 }}>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Typography
                      variant="body2"
                      gutterBottom
                      sx={{
                        color: "text.secondary",
                      }}
                    >
                      Name
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={() => {
                        setNameDraft(safeName);
                        setEditNameOpen(true);
                      }}
                      sx={{ p: 0.5 }}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <Typography variant="body1">{safeName || "Unnamed Safe"}</Typography>
                </Box>

                <Box>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Typography
                      variant="body2"
                      gutterBottom
                      sx={{
                        color: "text.secondary",
                      }}
                    >
                      Labels
                    </Typography>
                    <IconButton size="small" onClick={() => setEditLabelsOpen(true)} sx={{ p: 0.5 }}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                    {safeLabels.length > 0 ? (
                      safeLabels.map((label) => <Chip key={label} label={label} size="small" variant="outlined" />)
                    ) : (
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary",
                        }}
                      >
                        No labels
                      </Typography>
                    )}
                  </Box>
                </Box>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 8 }}>
              <Paper elevation={0} variant="outlined" sx={{ p: 3 }}>
                <Typography variant="h6" component="h2" gutterBottom>
                  On-chain configuration
                </Typography>
                <Divider sx={{ mb: 2 }} />
                {safeStorage && <ViewSafeStorage safeStorage={safeStorage} />}
              </Paper>
            </Grid>
          </Grid>
        </Box>
      )}

      {/* Edit Name Dialog */}
      <Dialog open={editNameOpen} onClose={() => setEditNameOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          Edit Safe Name
          <IconButton
            aria-label="close"
            onClick={() => setEditNameOpen(false)}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Safe Name"
            fullWidth
            variant="outlined"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault(); // else the Enter also clicks the edit button that gets focus back
              saveName();
            }}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditNameOpen(false)}>Cancel</Button>
          <Button onClick={saveName} variant="contained">
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Labels Dialog */}
      <Dialog open={editLabelsOpen} onClose={() => setEditLabelsOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          Edit Safe Labels
          <IconButton
            aria-label="close"
            onClick={() => setEditLabelsOpen(false)}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              mb: 2,
            }}
          >
            Labels help you organize and categorize your Safe accounts.
          </Typography>

          <Box sx={{ display: "flex", gap: 1, mb: 3 }}>
            <TextField
              label="Add new label"
              variant="outlined"
              size="small"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              fullWidth
            />
            <Button
              variant="contained"
              onClick={handleAddLabel}
              disabled={!newLabel.trim() || safeLabels.includes(newLabel.trim())}
            >
              Add
            </Button>
          </Box>

          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {safeLabels.map((label) => (
              <Chip key={label} label={label} onDelete={() => handleRemoveLabel(label)} sx={{ m: 0.5 }} />
            ))}
            {safeLabels.length === 0 && (
              <Typography
                variant="body2"
                sx={{
                  color: "text.secondary",
                  py: 2,
                }}
              >
                No labels added yet
              </Typography>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditLabelsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Settings;

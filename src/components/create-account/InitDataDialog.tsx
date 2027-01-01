import { Close as CloseIcon } from "@mui/icons-material";
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Paper, Stack, Typography } from "@mui/material";
import type React from "react";
import { describeSetup, type SetupField } from "../../utils/setupCalldata";
import AccountAddress from "../common/AccountAddress";

interface InitDataDialogProps {
  open: boolean;
  onClose: () => void;
  initData: `0x${string}`;
}

const decode = (initData: `0x${string}`): SetupField[] | undefined => {
  if (initData === "0x") return undefined;
  try {
    return describeSetup(initData);
  } catch (err) {
    console.error("Failed to decode initData:", err);
    return undefined;
  }
};

const InitDataDialog: React.FC<InitDataDialogProps> = ({ open, onClose, initData }) => {
  const fields = decode(initData);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        Setup calldata
        <IconButton onClick={onClose} size="small" aria-label="Close">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {fields ? (
          <Stack spacing={2}>
            {fields.map((field) => (
              <Box key={field.label}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {field.label}
                </Typography>
                {"addresses" in field ? (
                  field.addresses.map((address, index) => (
                    <Box key={index}>
                      <AccountAddress address={address} />
                    </Box>
                  ))
                ) : (
                  <Typography variant="body2" sx={{ wordBreak: "break-all" }}>
                    {field.value}
                  </Typography>
                )}
              </Box>
            ))}
            <Box>
              <Typography variant="body2" sx={{ color: "text.secondary" }} gutterBottom>
                Raw calldata of setup()
              </Typography>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="body2" sx={{ fontFamily: "monospace", wordBreak: "break-all" }}>
                  {initData}
                </Typography>
              </Paper>
            </Box>
          </Stack>
        ) : (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Unable to decode initData
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default InitDataDialog;

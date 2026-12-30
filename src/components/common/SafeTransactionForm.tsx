import { Box, TextField } from "@mui/material";
import Grid from "@mui/material/Grid";
import type React from "react";
import { usePublicClient } from "wagmi";
import { mainnet } from "wagmi/chains";
import { useSafeWalletContext } from "../../context/WalletContext";
import { describeSafeTx } from "../../utils/safeTxHints";
import type { SafeTransactionParams } from "../../utils/utils";

interface SafeTransactionFormProps {
  transaction: SafeTransactionParams;
  readOnly?: boolean; // Determines if the form is read-only
  onChange?: (field: keyof SafeTransactionParams, value: string | number) => void; // Change handler
}

const SafeTransactionForm: React.FC<SafeTransactionFormProps> = ({ transaction, readOnly = false, onChange }) => {
  const handleFieldChange = (field: keyof SafeTransactionParams) => (event: React.ChangeEvent<HTMLInputElement>) => {
    if (onChange) {
      onChange(field, event.target.value);
    }
  };

  const { safeDeployment } = useSafeWalletContext();
  const { nativeCurrency } = usePublicClient()?.chain ?? mainnet;
  const hints = describeSafeTx(transaction, nativeCurrency, safeDeployment?.multiSendCallOnly);
  const hint = (field: keyof SafeTransactionParams) =>
    hints[field] && (
      <Box component="span" sx={{ color: hints[field].isWarning ? "warning.main" : undefined }}>
        {hints[field].text}
      </Box>
    );

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, md: 8 }}>
        <TextField
          label="To"
          placeholder="0x"
          value={transaction.to}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("to")}
          variant="outlined"
        />
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <TextField
          label="Value"
          placeholder="0"
          value={transaction.value.toString()}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("value")}
          helperText={hint("value")}
          variant="outlined"
        />
      </Grid>
      <Grid size={12}>
        <TextField
          label="Data"
          value={transaction.data}
          placeholder={transaction.data}
          fullWidth
          multiline
          minRows={3}
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("data")}
          variant="outlined"
        />
      </Grid>
      <Grid size={{ xs: 6, md: 3 }}>
        <TextField
          label="Operation"
          placeholder="0"
          value={transaction.operation.toString()}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("operation")}
          helperText={hint("operation")}
          variant="outlined"
        />
      </Grid>
      <Grid size={{ xs: 6, md: 3 }}>
        <TextField
          label="SafeTxGas"
          value={transaction.safeTxGas.toString()}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("safeTxGas")}
          variant="outlined"
        />
      </Grid>
      <Grid size={{ xs: 6, md: 3 }}>
        <TextField
          label="BaseGas"
          value={transaction.baseGas.toString()}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("baseGas")}
          variant="outlined"
        />
      </Grid>
      <Grid size={{ xs: 6, md: 3 }}>
        <TextField
          label="GasPrice"
          value={transaction.gasPrice.toString()}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("gasPrice")}
          helperText={hint("gasPrice")}
          variant="outlined"
        />
      </Grid>
      <Grid size={{ xs: 12, md: 5 }}>
        <TextField
          label="GasToken"
          value={transaction.gasToken}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("gasToken")}
          helperText={hint("gasToken")}
          variant="outlined"
        />
      </Grid>
      <Grid size={{ xs: 12, md: 5 }}>
        <TextField
          label="RefundReceiver"
          value={transaction.refundReceiver}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("refundReceiver")}
          helperText={hint("refundReceiver")}
          variant="outlined"
        />
      </Grid>
      <Grid size={{ xs: 12, md: 2 }}>
        <TextField
          label="Nonce"
          value={transaction.nonce.toString()}
          fullWidth
          slotProps={{
            input: {
              readOnly: readOnly,
            },
          }}
          onChange={handleFieldChange("nonce")}
          variant="outlined"
        />
      </Grid>
    </Grid>
  );
};

export default SafeTransactionForm;

import ContentPasteIcon from "@mui/icons-material/ContentPaste";
import { Box, Button, Stack, TextField, Typography } from "@mui/material";
import { useState } from "react";

// Clipboard reads need a secure origin and a browser that allows them for web pages.
const canPaste = typeof navigator !== "undefined" && !!navigator.clipboard?.readText;

const ImportTransactionStep: React.FC<{
  transactionImportHex: string;
  setTransactionImportHex: (value: string) => void;
  onImport: () => void;
  error?: string;
}> = ({ transactionImportHex, setTransactionImportHex, onImport, error }) => {
  const [pasteError, setPasteError] = useState<string>();
  const paste = async () => {
    try {
      setTransactionImportHex((await navigator.clipboard.readText()).trim());
      setPasteError(undefined);
    } catch {
      setPasteError("Could not read the clipboard. Allow clipboard access or paste with Ctrl+V / Cmd+V.");
    }
  };

  return (
    <>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Paste the shared transaction
        </Typography>
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
          }}
        >
          Paste what another owner sent you. If you signed it yourself earlier, paste your own copy to continue.
        </Typography>
      </Box>

      <TextField
        fullWidth
        multiline
        rows={4}
        label="Transaction Data"
        value={transactionImportHex}
        onChange={(e) => {
          setTransactionImportHex(e.target.value);
          setPasteError(undefined);
        }}
        error={!!(pasteError ?? error)}
        helperText={pasteError ?? error}
        sx={{ mb: 3 }}
      />

      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        {canPaste && (
          <Button variant="outlined" startIcon={<ContentPasteIcon />} onClick={paste} sx={{ flexShrink: 0 }}>
            Paste from clipboard
          </Button>
        )}
        <Button
          variant="contained"
          fullWidth
          onClick={onImport}
          disabled={!transactionImportHex || transactionImportHex === "0x"}
        >
          Import Transaction
        </Button>
      </Stack>
    </>
  );
};

export default ImportTransactionStep;

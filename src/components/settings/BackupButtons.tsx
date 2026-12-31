import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from "@mui/material";
import { type ChangeEvent, useRef, useState } from "react";
import { createBackup, restoreBackup } from "../../settings/backup";

const downloadBackup = () => {
  const url = URL.createObjectURL(new Blob([createBackup()], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `alt-safe-backup-${new Date().toISOString().split("T")[0]}.json`;
  link.click();
  URL.revokeObjectURL(url);
};

const BackupButtons: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [restored, setRestored] = useState<string>();

  const attempt = (action: () => void) => {
    setError(undefined);
    try {
      action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const text = await input.files?.[0]?.text();
    input.value = ""; // so the same file can be picked again
    if (text !== undefined) attempt(() => setRestored(restoreBackup(text)));
  };

  return (
    <>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={() => attempt(downloadBackup)}>
          Download backup
        </Button>
        <Button variant="outlined" onClick={() => fileInputRef.current?.click()}>
          Restore backup
        </Button>
      </Stack>
      <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={restore} hidden />
      {error && <Alert severity="error">{error}</Alert>}
      {/* No other way out than a reload: the open app still holds the old data and would save it over the restored one. */}
      <Dialog open={restored !== undefined} aria-labelledby="backup-restored-title">
        <DialogTitle id="backup-restored-title">Backup restored</DialogTitle>
        <DialogContent>{restored}</DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => window.location.assign("/home")}>
            Reload app
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default BackupButtons;

import { Box, Button } from "@mui/material";
import { ExecutionResult } from "../create/ExecuteStep";

const ExecutionCompleteStep: React.FC<{
  transactionHash: `0x${string}`;
  safeTransactionHash: `0x${string}`;
  onReset: () => void;
}> = ({ transactionHash, safeTransactionHash, onReset }) => {
  return (
    <Box>
      <ExecutionResult hash={transactionHash} safeTxHash={safeTransactionHash} />
      <Button variant="outlined" onClick={onReset} sx={{ mt: 2 }}>
        Create New Transaction
      </Button>
    </Box>
  );
};

export default ExecutionCompleteStep;

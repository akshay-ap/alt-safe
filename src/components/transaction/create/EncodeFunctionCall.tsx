import { Box, Button, Paper, TextField, Typography } from "@mui/material";
import Grid from "@mui/material/Grid";
import type React from "react";
import { useMemo, useState } from "react";
import { type AbiFunction, type BaseError, encodeFunctionData, type Hex, isAddress, parseAbiItem } from "viem";
import { type Transaction, TransactionType } from "../../../context/types";
import { parseFunctionArg } from "../../../utils/functionArgs";

interface EncodeFunctionCallProps {
  onAdd: (transaction: Transaction) => void;
  groupInfo: {
    name: string;
  };
}

// Type for form data to maintain separation of concerns
interface FormData {
  functionSignature: string;
  to: string;
  value: string;
  /** Keyed by position: unnamed parameters all have name "" and would share one value. */
  parameters: Record<number, string>;
}

const EncodeFunctionCall: React.FC<EncodeFunctionCallProps> = ({ onAdd, groupInfo }) => {
  const [formData, setFormData] = useState<FormData>({
    functionSignature: "",
    to: "",
    value: "0",
    parameters: {},
  });

  // Parse ABI item safely - follows Single Responsibility Principle
  const parsedAbiItem = useMemo((): AbiFunction | null => {
    if (!formData.functionSignature.trim()) return null;

    try {
      const abiItem = parseAbiItem(formData.functionSignature) as AbiFunction;

      // Validate it's a function
      if (abiItem.type !== "function") {
        return null;
      }

      return abiItem;
    } catch (error) {
      return null;
    }
  }, [formData.functionSignature]);

  // Handle input changes - follows DRY principle
  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Handle parameter changes - follows DRY principle
  const handleParameterChange = (index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      parameters: { ...prev.parameters, [index]: value },
    }));
  };

  // Encode on every change so Add is only enabled for a call that encodes.
  const encoded = useMemo((): { data?: Hex; error?: string } => {
    if (!parsedAbiItem) return {};
    try {
      const args = parsedAbiItem.inputs.map((input, index) =>
        parseFunctionArg(input, formData.parameters[index] ?? ""),
      );
      return { data: encodeFunctionData({ abi: [parsedAbiItem], functionName: parsedAbiItem.name, args }) };
    } catch (error) {
      return { error: (error as BaseError).shortMessage ?? (error as Error).message };
    }
  }, [parsedAbiItem, formData.parameters]);

  const toInvalid = formData.to !== "" && !isAddress(formData.to);
  const valueInvalid = !/^\d+$/.test(formData.value);
  const canAdd = !!encoded.data && isAddress(formData.to) && !valueInvalid;

  // Handle form submission - follows Single Responsibility Principle
  const handleSubmit = () => {
    if (!canAdd || !encoded.data) return;
    const transaction: Transaction = {
      type: TransactionType.CONTRACT_CALL,
      groupName: groupInfo.name,
      actionName: `${parsedAbiItem?.name || "Function Call"}`,
      to: formData.to as `0x${string}`,
      value: formData.value,
      data: encoded.data,
    };

    onAdd(transaction);

    // Reset form after successful submission
    setFormData({
      functionSignature: "",
      to: "",
      value: "0",
      parameters: {},
    });
  };

  return (
    // Same card as the template forms: header, fields, then the action in a footer.
    <Paper variant="outlined">
      <Box sx={{ p: 3, borderBottom: 1, borderColor: "divider" }}>
        <Typography variant="h5" component="h2">
          Call any contract function
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Paste a Solidity function signature; a field appears for each of its parameters.
        </Typography>
      </Box>

      <Grid container spacing={3} sx={{ p: 3 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Contract Address"
            placeholder="0x..."
            value={formData.to}
            error={toInvalid}
            helperText={toInvalid ? "Enter a valid address (check the checksum)" : undefined}
            onChange={(e) => handleInputChange("to", e.target.value)}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Value (wei)"
            error={valueInvalid}
            helperText={valueInvalid ? "Enter a whole number of wei" : "Native token sent with the call, in wei."}
            type="number"
            value={formData.value}
            onChange={(e) => handleInputChange("value", e.target.value)}
          />
        </Grid>
        {/* Function Signature Input */}
        <Grid size={12}>
          <TextField
            fullWidth
            label="Function Signature"
            placeholder="function balanceOf(address owner) view returns (uint)"
            value={formData.functionSignature}
            onChange={(e) => handleInputChange("functionSignature", e.target.value)}
          />
        </Grid>

        {/* Function Parameters */}
        {parsedAbiItem?.inputs && parsedAbiItem.inputs.length > 0 && (
          <Grid size={12}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Parameters for {parsedAbiItem.name}
              </Typography>

              <Grid container spacing={2}>
                {parsedAbiItem.inputs.map((input, index) => (
                  <Grid size={12} key={`${input.name || index}-${input.type}`}>
                    <TextField
                      fullWidth
                      label={input.name || `Parameter ${index}`}
                      placeholder={`Enter ${input.type} value`}
                      value={formData.parameters[index] || ""}
                      onChange={(e) => handleParameterChange(index, e.target.value)}
                      helperText={`Type: ${input.type}${/\]$|^tuple/.test(input.type) ? ', as a JSON array, e.g. ["1", "2"]' : ""}`}
                    />
                  </Grid>
                ))}
              </Grid>
            </Paper>
          </Grid>
        )}
      </Grid>
      <Box
        sx={{
          px: 3,
          py: 2,
          borderTop: 1,
          borderColor: "divider",
          display: "flex",
          gap: 2,
          alignItems: "center",
          justifyContent: "flex-end",
        }}
      >
        {encoded.error && Object.keys(formData.parameters).length > 0 && (
          <Typography variant="body2" color="error">
            {encoded.error}
          </Typography>
        )}
        <Button variant="contained" onClick={handleSubmit} disabled={!canAdd}>
          Add to batch
        </Button>
      </Box>
    </Paper>
  );
};

export default EncodeFunctionCall;

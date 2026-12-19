import { Box, Button, TextField, Typography } from "@mui/material";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { type Address, isAddress, maxUint256, zeroAddress } from "viem";
import { useCreateTransactionContext } from "../../../context/CreateTransactionContext";
import { nonceWarning } from "../../../utils/safeTransaction";

const isUint = (value: string) => /^\d+$/.test(value) && BigInt(value) <= maxUint256;
const WHOLE_NUMBER = "Enter a whole number, 0 or more.";
const INVALID_ADDRESS = "Enter a valid address, or leave empty for the default.";
// Empty means the default, the zero address.
const isRefundAddress = (value: string) => value === "" || isAddress(value);

const TransactionParamsForm: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const {
    nonce,
    onChainNonce,
    gasPrice,
    baseGas,
    safeTxGas,
    refundTokenAddress,
    refundToAddress,
    setNonce,
    setGasPrice,
    setSafeTxGas,
    setBaseGas,
    setRefundToAddress,
    setRefundTokenAddress,
  } = useCreateTransactionContext();

  const [newNonce, setNewNonce] = useState(nonce.toString());
  const [newGasPrice, setNewGasPrice] = useState(gasPrice.toString());
  const [newBaseGas, setNewBaseGas] = useState(baseGas.toString());
  const [newSafeTxGas, setNewSafeTxGas] = useState(safeTxGas.toString());
  const [newRefundTokenAddress, setNewRefundTokenAddress] = useState<string>(refundTokenAddress);
  const [newRefundToAddress, setNewRefundToAddress] = useState<string>(refundToAddress);

  // Track if user has manually edited fields
  const hasUserEditedNonce = useRef(false);
  const hasUserEditedGasPrice = useRef(false);
  const hasUserEditedBaseGas = useRef(false);
  const hasUserEditedSafeTxGas = useRef(false);

  // Only sync with context if user hasn't manually edited
  useEffect(() => {
    if (!hasUserEditedNonce.current) {
      setNewNonce(nonce.toString());
    }
  }, [nonce]);

  useEffect(() => {
    if (!hasUserEditedGasPrice.current) {
      setNewGasPrice(gasPrice.toString());
    }
  }, [gasPrice]);

  useEffect(() => {
    if (!hasUserEditedBaseGas.current) {
      setNewBaseGas(baseGas.toString());
    }
  }, [baseGas]);

  useEffect(() => {
    if (!hasUserEditedSafeTxGas.current) {
      setNewSafeTxGas(safeTxGas.toString());
    }
  }, [safeTxGas]);

  useEffect(() => {
    setNewRefundTokenAddress(refundTokenAddress);
  }, [refundTokenAddress]);

  useEffect(() => {
    setNewRefundToAddress(refundToAddress);
  }, [refundToAddress]);

  const nonceValid = isUint(newNonce);
  const gasPriceValid = isUint(newGasPrice);
  const baseGasValid = isUint(newBaseGas);
  const safeTxGasValid = isUint(newSafeTxGas);
  const refundTokenValid = isRefundAddress(newRefundTokenAddress);
  const refundToValid = isRefundAddress(newRefundToAddress);
  const allValid = nonceValid && gasPriceValid && baseGasValid && safeTxGasValid && refundTokenValid && refundToValid;
  const nonceHint = nonceValid ? nonceWarning(BigInt(newNonce), onChainNonce) : undefined;

  const handleSave = () => {
    setNonce(BigInt(newNonce));
    setGasPrice(BigInt(newGasPrice));
    setSafeTxGas(BigInt(newSafeTxGas));
    setBaseGas(BigInt(newBaseGas));
    setRefundTokenAddress((newRefundTokenAddress || zeroAddress) as Address);
    setRefundToAddress((newRefundToAddress || zeroAddress) as Address);

    // Reset edit flags after saving
    hasUserEditedNonce.current = false;
    hasUserEditedGasPrice.current = false;
    hasUserEditedBaseGas.current = false;
    hasUserEditedSafeTxGas.current = false;
    onSaved?.();
  };

  const handleNonceChange = (value: string) => {
    hasUserEditedNonce.current = true;
    setNewNonce(value.trim());
  };

  const handleGasPriceChange = (value: string) => {
    hasUserEditedGasPrice.current = true;
    setNewGasPrice(value.trim());
  };

  const handleBaseGasChange = (value: string) => {
    hasUserEditedBaseGas.current = true;
    setNewBaseGas(value.trim());
  };

  const handleSafeTxGasChange = (value: string) => {
    hasUserEditedSafeTxGas.current = true;
    setNewSafeTxGas(value.trim());
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, p: 2 }} id="transaction-params-form">
      <Typography variant="h6" gutterBottom id="transaction-params-title">
        Nonce, gas and refund
      </Typography>

      <Typography
        variant="body2"
        id="transaction-params-description"
        sx={{
          color: "text.secondary",
          mb: 2,
        }}
      >
        Applied to the Safe transaction built from this batch. The nonce starts at the Safe's next one; set a higher one
        to queue, or the same as a pending transaction to replace it.
      </Typography>

      <TextField
        id="nonce-input"
        fullWidth
        label="Nonce"
        value={newNonce}
        onChange={(e) => handleNonceChange(e.target.value)}
        size="small"
        error={!nonceValid}
        helperText={nonceValid ? (nonceHint ?? "Set custom nonce.") : WHOLE_NUMBER}
        slotProps={{
          formHelperText: { sx: nonceHint ? { color: "warning.main" } : undefined },
        }}
      />

      <TextField
        id="gas-price-input"
        fullWidth
        label="Gas Price"
        value={newGasPrice}
        onChange={(e) => handleGasPriceChange(e.target.value)}
        size="small"
        error={!gasPriceValid}
        helperText={gasPriceValid ? "Set a custom gas price." : WHOLE_NUMBER}
      />

      <TextField
        id="base-gas-input"
        fullWidth
        label="Base gas"
        value={newBaseGas}
        onChange={(e) => handleBaseGasChange(e.target.value)}
        size="small"
        error={!baseGasValid}
        helperText={baseGasValid ? "Set a custom base gas." : WHOLE_NUMBER}
      />

      <TextField
        id="safeTx-gas-input"
        fullWidth
        label="Safe Tx gas"
        value={newSafeTxGas}
        onChange={(e) => handleSafeTxGasChange(e.target.value)}
        size="small"
        error={!safeTxGasValid}
        helperText={safeTxGasValid ? "Set a custom safeTx gas." : WHOLE_NUMBER}
      />

      <TextField
        id="refund-token-address-input"
        fullWidth
        label="Refund Token Address"
        value={newRefundTokenAddress}
        onChange={(e) => setNewRefundTokenAddress(e.target.value.trim())}
        placeholder="0x... (default: ETH)"
        size="small"
        error={!refundTokenValid}
        helperText={
          refundTokenValid
            ? "Token address for transaction fee refunds. Default is ETH (0x0000000000000000000000000000000000000000)."
            : INVALID_ADDRESS
        }
      />

      <TextField
        id="refund-to-address-input"
        fullWidth
        label="Refund To Address"
        value={newRefundToAddress}
        onChange={(e) => setNewRefundToAddress(e.target.value.trim())}
        placeholder="0x... (default: tx.origin)"
        size="small"
        error={!refundToValid}
        helperText={
          refundToValid
            ? "Address to receive transaction fee refunds. Default is the transaction originator."
            : INVALID_ADDRESS
        }
      />

      <Box sx={{ display: "flex", gap: 2, mt: 2 }}>
        <Button
          id="save-params-button"
          variant="contained"
          color="primary"
          onClick={handleSave}
          disabled={!allValid}
          sx={{ flex: 1 }}
        >
          Save
        </Button>
      </Box>
    </Box>
  );
};

export default TransactionParamsForm;

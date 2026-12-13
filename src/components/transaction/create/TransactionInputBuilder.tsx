import DeveloperModeIcon from "@mui/icons-material/DeveloperMode";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Container,
  FormControlLabel,
  IconButton,
  ListItem,
  Paper,
  Radio,
  RadioGroup,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import { readContract } from "@wagmi/core";
import type React from "react";
import { useEffect, useState } from "react";
import { type AbiFunction, encodeFunctionData, parseAbi, parseAbiItem } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import {
  type Transaction,
  type TransactionSpec,
  type TransactionType,
  ValidationType,
  ValueFetchType,
} from "../../../context/types";
import { useSafeWalletContext } from "../../../context/WalletContext";
import { useShowDebugView } from "../../../settings/debugView";
import { createBigIntParser } from "../../../utils/parser";
import { config } from "../../../wagmi";
import AccountAddress from "../../common/AccountAddress";
import AddressAutocomplete from "../../common/AddressAutocomplete";
import AddressInput from "../../common/AddressInput";
import TransactionDebugDialog from "../../dialogs/TransactionDebugDialog";

interface TransactionInputBuilderProps {
  onAdd: (transaction: Transaction) => void;
  spec: TransactionSpec;
  groupInfo: {
    name: string;
  };
}

enum DetailValueType {
  Text = "Text",
  Number = "Number",
  Address = "Address",
  BigInt = "BigInt",
}

const TransactionInputBuilder: React.FC<TransactionInputBuilderProps> = ({ onAdd, spec, groupInfo }) => {
  const { chainId } = useAccount();
  const { safeAccount } = useSafeWalletContext();
  const publicClient = usePublicClient();
  const theme = useTheme();

  const parser = createBigIntParser();

  // Initialize state dynamically
  const initialContext = {
    safeAddress: safeAccount,
    ...Object.fromEntries(Object.entries(spec.context || {}).map(([key, item]) => [key, item?.defaultValue])),
  };

  const initialInputs = Object.fromEntries(spec.inputs.map((input) => [input.name, ""]));

  const [context, setContext] = useState<Record<string, any>>(initialContext);
  const [inputs, setInputs] = useState<Record<string, string>>(initialInputs);
  const [errors, setErrors] = useState<Record<string, { id: string; errorMessage: string }[]>>({});
  const [touchedInputs, setTouchedInputs] = useState<Record<string, boolean>>(
    Object.fromEntries(spec.inputs.map((input) => [input.name, false])),
  );
  const [debugDialogOpen, setDebugDialogOpen] = useState<boolean>(false);
  const showDebugView = useShowDebugView();

  const inputValidations = spec.onUpdateValidations.reduce((acc: Record<string, any[]>, validation) => {
    const { variable, ...rest } = validation;
    const name = variable.split(".")[1];
    if (!acc[name]) {
      acc[name] = [];
    }
    acc[name].push(rest);
    return acc;
  }, {});

  const getDetailValue = (type: string, value: string) => {
    const val = parser.parse(value).evaluate({ context, inputs });

    // NaN: arithmetic on a value whose read failed.
    if (val === undefined || Number.isNaN(val)) {
      return;
    }

    const parsedValue = val.toString();
    switch (type) {
      case DetailValueType.Text:
        return <Typography variant="body2">{parsedValue}</Typography>;
      case DetailValueType.Number:
        return <Typography variant="body2">{val}</Typography>;

      case DetailValueType.Address:
        return (
          <Tooltip title={parsedValue}>
            <span>
              <AccountAddress address={parsedValue} short />
            </span>
          </Tooltip>
        );
      case DetailValueType.BigInt:
        return <Typography variant="body2">{BigInt(val).toString()}</Typography>;
      default:
        return <Typography variant="body2">{value}</Typography>;
    }
  };

  // Fetch context values from blockchain
  /**
   *  biome-ignore lint/correctness/useExhaustiveDependencies(errors): No need to re-run effect when errors changes.
   *  biome-ignore lint/correctness/useExhaustiveDependencies(spec.onInputUpdate): No need to re-run effect as spec is not expectec to change.
   *  biome-ignore lint/correctness/useExhaustiveDependencies(context): Adding context to dependencies will cause infinite re-render.
   *  biome-ignore lint/correctness/useExhaustiveDependencies(parser.parse): parser is stateless; its per-render instance must not retrigger the fetch.
   */
  useEffect(() => {
    // Only run onInputUpdate logic if at least one input has been touched
    const hasAnyTouchedInput = Object.values(touchedInputs).some((touched) => touched);
    if (!hasAnyTouchedInput) {
      return;
    }

    // Only the latest run may write: an older reply (previous token, previous Safe) must not overwrite it.
    let stale = false;
    // safeAddress from the hook: the context copy lags a Safe switch by one render.
    const scope = { context: { ...context, safeAddress: safeAccount } as Record<string, any>, inputs };

    const updateContextValues = async () => {
      for (const update of spec.onInputUpdate) {
        const { variable, value } = update;

        try {
          if (value.type === ValueFetchType.RPC_CALL) {
            const ctx = value.data;
            const abi = parseAbi([ctx.method]) as AbiFunction[];

            const args = ctx.args.map((arg: string) => parser.parse(arg).evaluate(scope));
            const to = parser.parse(ctx.to).evaluate(scope);

            const result = (
              (await readContract(config, {
                address: to,
                abi,
                functionName: abi[0].name,
                args,
              })) as any
            ).toString();
            if (stale) return;

            setContext((prevContext) => ({
              ...prevContext,
              [variable.split(".")[1]]: result,
            }));

            // Remove error with id value.id if it exists in errors
            setErrors((prevErrors) => {
              const currentErrors = prevErrors[variable.split(".")[1]] || [];
              const updatedErrors = currentErrors.filter((err) => err.id !== value.id);
              return { ...prevErrors, [variable.split(".")[1]]: updatedErrors };
            });
          } else if (value.type === ValueFetchType.RPC_GET_BALANCE) {
            const ctx = value.data;
            const arg = parser.parse(ctx.params[0]).evaluate(scope);
            const result = (await publicClient.getBalance({ address: arg })).toString();
            if (stale) return;

            setContext((prevContext) => ({
              ...prevContext,
              [variable.split(".")[1]]: result,
            }));

            // Remove error with id value.id if it exists in errors
            setErrors((prevErrors) => {
              const currentErrors = prevErrors[variable.split(".")[1]] || [];
              const updatedErrors = currentErrors.filter((err) => err.id !== value.id);
              return { ...prevErrors, [variable.split(".")[1]]: updatedErrors };
            });
          }
        } catch (error) {
          if (stale) return;
          console.warn(`Failed to fetch data for ${variable}`);
          console.error(error);
          // A failed read must not leave the previous token's value behind for validation.
          setContext((prevContext) => ({ ...prevContext, [variable.split(".")[1]]: undefined }));
          setErrors((prevErrors) => {
            const errorMessage = value.data.errorMessage || `Failed to fetch data for [${variable}]`;
            const errorKey = variable.split(".")[1];
            const currentErrors = prevErrors[errorKey] || [];
            const updatedErrors = currentErrors.find((err) => err.id === value.id)
              ? currentErrors
              : [...currentErrors, { id: value.id, errorMessage }];
            return {
              ...prevErrors,
              [errorKey]: updatedErrors,
            };
          });
        }
      }
    };

    // Debounced: one read per typing pause, not one per keystroke.
    const timer = setTimeout(updateContextValues, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [inputs, publicClient, touchedInputs, safeAccount]);

  useEffect(() => {
    setContext((prevContext) => ({
      ...prevContext,
      safeAddress: safeAccount,
    }));
  }, [safeAccount]);

  /**
   * biome-ignore lint/correctness/useExhaustiveDependencies(context): Valdation should re-run whenever context updates
   * biome-ignore lint/correctness/useExhaustiveDependencies(touchedInputs[name]): No need to re-run validation when touchedInputs changes.
   */
  useEffect(() => {
    for (const name of Object.keys(inputs)) {
      if (touchedInputs[name]) {
        validateInput(name, inputs[name]);
      }
    }
  }, [context, inputs]);

  // Validation logic
  const validateInput = (name: string, value: string) => {
    const errors: { id: string; errorMessage: string }[] = [];

    for (const rule of inputValidations[name] || []) {
      if (rule.type === ValidationType.expression) {
        let result: unknown;
        try {
          result = parser.parse(rule.value).evaluate({ context, inputs });
        } catch {
          // e.g. bigIntGte on a value whose read failed: a rule that can't be evaluated fails.
        }
        if (!result) errors.push({ id: rule.id, errorMessage: rule.errorMessage });
      }
      if (rule.type === ValidationType.regex) {
        if (!new RegExp(rule.value).test(value)) errors.push({ id: rule.id, errorMessage: rule.errorMessage });
      }
    }

    setErrors((prevErrors) => ({ ...prevErrors, [name]: errors }));
  };

  // Handle input change
  const handleInputChange = (name: string, value: string) => {
    setTouchedInputs((prev) => ({ ...prev, [name]: true }));
    setInputs((prevInputs) => ({ ...prevInputs, [name]: value }));
    // validateInput(name, value);
  };

  // Generate transaction calldata
  const handleSubmit = () => {
    let calldata: `0x${string}` = "0x";
    if ("data" in spec.onFinalize) {
      calldata = parser.parse(spec.onFinalize.data).evaluate({ context, inputs });
      // Odd-length hex is padded differently when hashed and when executed, so the signature would not match.
      if (!/^0x([0-9a-fA-F]{2})*$/.test(calldata)) {
        throw new Error("Data must be 0x-prefixed hex of whole bytes");
      }
    } else if (spec.functionSignature && "calldataArgs" in spec.onFinalize) {
      const abiItem = parseAbiItem(spec.functionSignature) as AbiFunction;

      calldata = encodeFunctionData({
        abi: [abiItem],
        functionName: abiItem.name,
        args: spec.onFinalize.calldataArgs.map((arg) => parser.parse(arg).evaluate({ context, inputs })),
      });
    }

    const transaction: Transaction = {
      type: spec.summaryView as TransactionType,
      groupName: groupInfo.name,
      actionName: spec.name,
      // Templates may evaluate to a number (e.g. "0"); shared payloads require wei as a decimal string.
      value: BigInt(parser.parse(spec.onFinalize.value).evaluate({ context, inputs })).toString(),
      to: parser.parse(spec.onFinalize.to).evaluate({ context, inputs }),
      data: calldata,
    };

    onAdd(transaction);
  };

  return (
    <Container
      id={`transaction-input-${spec.name?.toLowerCase().replace(/\s+/g, "-")}`}
      sx={{ position: "relative", p: "0 !important" }}
    >
      {/* Single Unified Card */}
      <Paper variant="outlined" sx={{ overflow: "hidden", display: "flex", flexDirection: "column" }}>
        {/* Header Section */}
        <Box sx={{ borderBottom: `1px solid ${theme.palette.divider}`, p: 3 }}>
          {/* Protocol and action are in the breadcrumb above the card, so the title row carries only the description. */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography variant="h5" component="h2" sx={{ flex: 1 }}>
              {spec.display.description}
            </Typography>
            {showDebugView && (
              <Tooltip title="Inspect how this action is built">
                <IconButton onClick={() => setDebugDialogOpen(true)} size="small" aria-label="Inspect action">
                  <DeveloperModeIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Box>

        {/* Content Section */}
        <Box sx={{ flex: 1, p: 3 }}>
          {/* Input Fields */}
          {spec.inputs.length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography
                variant="subtitle1"
                sx={{
                  mb: 2,
                  fontWeight: 600,
                  color: theme.palette.text.primary,
                }}
              >
                Parameters
              </Typography>

              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {spec.inputs.map((input) => (
                  <Box key={input.name}>
                    {input.type === "text" && (
                      <TextField
                        key={`textfield-${spec.name}-${input.name}`}
                        id={`textfield-${spec.name}-${input.name}`}
                        label={input.label}
                        value={inputs[input.name]}
                        onChange={(e) => handleInputChange(input.name, e.target.value)}
                        error={!!errors[input.name]?.length}
                        helperText={errors[input.name]?.map((err) => err.errorMessage).join(", ")}
                        fullWidth
                        variant="outlined"
                        size="medium"
                      />
                    )}

                    {input.type === "address" && (
                      <AddressInput
                        key={`address-${spec.name}-${input.name}`}
                        label={input.label}
                        value={inputs[input.name]}
                        onChange={(value) => handleInputChange(input.name, value)}
                        errorText={errors[input.name]?.map((err) => err.errorMessage).join(", ")}
                        helperText={errors[input.name]?.length > 0 ? undefined : `Enter ${input.label.toLowerCase()}`}
                        showAddressBook={true}
                        fullWidth
                        variant="outlined"
                        size="medium"
                      />
                    )}

                    {input.type === "selectOneRadio" && (
                      <Box>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 500,
                            color: theme.palette.text.primary,
                            mb: 1,
                          }}
                        >
                          {input.label}
                        </Typography>
                        <RadioGroup
                          row
                          name={input.name}
                          value={inputs[input.name]}
                          onChange={(e) => handleInputChange(input.name, e.target.value)}
                        >
                          {(
                            input.options?.find((option) => option.chainId === chainId)?.options ||
                            input.options?.find((option) => option.chainId === 0)?.options ||
                            []
                          ).map((option) => (
                            <FormControlLabel
                              key={`${input.name}-${option.value}`}
                              value={option.value}
                              control={<Radio />}
                              label={option.name}
                            />
                          ))}
                        </RadioGroup>
                      </Box>
                    )}

                    {input.type === "selectOne" && (
                      <Autocomplete
                        id={`selectOne-${spec.name}-${input.name}`}
                        options={
                          input.options?.find((option) => option.chainId === chainId)?.options ||
                          input.options?.find((option) => option.chainId === 0)?.options ||
                          []
                        }
                        getOptionLabel={(option) => (typeof option === "string" ? option : option.name)}
                        renderOption={(props, option) => (
                          <ListItem {...props} key={`${option.name}-${option.value}`}>
                            <Grid
                              container
                              sx={{
                                justifyContent: "space-between",
                                width: "100%",
                              }}
                            >
                              <Grid>
                                <Typography>{option.name}</Typography>
                              </Grid>
                              <Grid>
                                <Typography>{option.value}</Typography>
                              </Grid>
                            </Grid>
                          </ListItem>
                        )}
                        renderInput={(params) => (
                          <TextField {...params} label={input.label} fullWidth variant="outlined" size="medium" />
                        )}
                        onInputChange={(_event, newValue) => {
                          const selected = input.options
                            ?.find((opt) => opt.chainId === chainId)
                            ?.options.find((opt) => opt.name === newValue);
                          handleInputChange(input.name, selected ? selected.value : newValue);
                        }}
                      />
                    )}

                    {input.type === "selectOneWithFreeSolo" && (
                      <Autocomplete
                        id={`selectOneWithFreeSolo-${spec.name}-${input.name}`}
                        freeSolo={true}
                        options={
                          input.options?.find((option) => option.chainId === chainId)?.options ||
                          input.options?.find((option) => option.chainId === 0)?.options ||
                          []
                        }
                        getOptionLabel={(option) => (typeof option === "string" ? option : option.name)}
                        renderOption={(props, option) => (
                          <ListItem {...props} key={`${option.name}-${option.value}`}>
                            <Grid
                              container
                              sx={{
                                justifyContent: "space-between",
                                width: "100%",
                              }}
                            >
                              <Grid>
                                <Typography>{option.name}</Typography>
                              </Grid>
                              <Grid>
                                <Typography>{option.value}</Typography>
                              </Grid>
                            </Grid>
                          </ListItem>
                        )}
                        renderInput={(params) => (
                          <TextField {...params} label={input.label} fullWidth variant="outlined" size="medium" />
                        )}
                        onInputChange={(_event, newValue) => {
                          const selected = input.options
                            ?.find((opt) => opt.chainId === chainId)
                            ?.options.find((opt) => opt.name === newValue);
                          handleInputChange(input.name, selected ? selected.value : newValue);
                        }}
                      />
                    )}

                    {input.type === "selectOneWithFreeSoloAddress" && (
                      <AddressAutocomplete
                        value={inputs[input.name]}
                        onChange={(value) => {
                          handleInputChange(input.name, value);
                        }}
                        options={
                          input.options?.find((option) => option.chainId === chainId)?.options ||
                          input.options?.find((option) => option.chainId === 0)?.options ||
                          []
                        }
                        label={input.label}
                        showAddressBook={true}
                        helperText={
                          errors[input.name]?.length > 0 ? undefined : `Enter or select ${input.label.toLowerCase()}`
                        }
                        errorText={errors[input.name]?.map((err) => err.errorMessage).join(", ")}
                        freeSolo={true}
                      />
                    )}
                  </Box>
                ))}
              </Box>
            </Box>
          )}

          {/* Transaction Preview */}
          {spec.detailsView.length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography
                variant="subtitle1"
                sx={{
                  mb: 2,
                  fontWeight: 600,
                  color: theme.palette.text.primary,
                }}
              >
                Context
              </Typography>

              <Box sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 1.5, px: 2, py: 0.5 }}>
                {spec.detailsView.map((detail, index) => (
                  <Box
                    key={`${index}-${detail.label}`}
                    sx={{
                      display: "flex",
                      py: 1,
                      borderBottom: index < spec.detailsView.length - 1 ? `1px solid ${theme.palette.divider}` : "none",
                    }}
                  >
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 500,
                        color: theme.palette.text.secondary,
                        minWidth: "100px",
                        flexShrink: 0,
                      }}
                    >
                      {detail.label}
                    </Typography>
                    <Box sx={{ ml: 2, flex: 1 }}>{getDetailValue(detail.type, detail.value)}</Box>
                  </Box>
                ))}
              </Box>
            </Box>
          )}

          {/* Error Messages */}
          {Object.values(errors).flat().length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography
                variant="subtitle1"
                sx={{
                  mb: 2,
                  fontWeight: 600,
                  color: theme.palette.warning.main,
                }}
              >
                Issues
              </Typography>

              <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                {Object.values(errors)
                  .flat()
                  .map((error, index) => (
                    <Alert
                      key={`${error.id}-${index}`}
                      severity="warning"
                      sx={{
                        borderRadius: 1,
                        "& .MuiAlert-message": {
                          fontSize: "0.875rem",
                        },
                      }}
                    >
                      {error.errorMessage}
                    </Alert>
                  ))}
              </Box>
            </Box>
          )}
        </Box>

        {/* Footer with Submit Button */}
        <Box
          sx={{
            borderTop: `1px solid ${theme.palette.divider}`,
            px: 3,
            py: 2,
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <Button variant="contained" onClick={handleSubmit}>
            Add to batch
          </Button>
        </Box>
      </Paper>

      {showDebugView && (
        <TransactionDebugDialog
          open={debugDialogOpen}
          onClose={() => setDebugDialogOpen(false)}
          spec={spec}
          context={context}
          inputs={inputs}
          errors={errors}
        />
      )}
    </Container>
  );
};

export default TransactionInputBuilder;

import { Autocomplete, Box, ListItem, TextField, type TextFieldProps, Typography } from "@mui/material";
import Grid from "@mui/material/Grid";
import React from "react";
import { isAddress } from "viem";
import AccountAddress from "./AccountAddress";
import { useAddressBookSelector } from "./AddressBookSelector";

interface Option {
  name: string;
  value: string;
}

interface AddressAutocompleteProps extends Omit<TextFieldProps, "onChange"> {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  label: string;
  showAddressBook?: boolean;
  helperText?: string;
  errorText?: string;
  freeSolo?: boolean;
}

const AddressAutocomplete: React.FC<AddressAutocompleteProps> = ({
  value,
  onChange,
  options,
  label,
  showAddressBook = true,
  helperText,
  errorText,
  freeSolo = true,
}) => {
  const [inputValue, setInputValue] = React.useState(value);

  // Check if current value is a valid address for validation display
  const isValidAddress = value ? isAddress(value) : true;
  const showError = !isValidAddress && value !== "";

  // Use the address book selector hook
  const { iconButton, menuComponent, hasAddresses } = useAddressBookSelector({
    showAddressBook,
    onAddressSelect: (address: string) => {
      onChange(address);
      setInputValue(address);
    },
    size: "small",
    variant: "icon",
  });

  const handleAutocompleteChange = (_event: any, newValue: unknown) => {
    const typedValue = newValue as Option | string | null;
    if (typeof typedValue === "string") {
      onChange(typedValue);
      setInputValue(typedValue);
    } else if (typedValue && typeof typedValue === "object" && "value" in typedValue) {
      onChange(typedValue.value);
      setInputValue(typedValue.value);
    } else {
      onChange("");
      setInputValue("");
    }
  };

  const handleInputChange = (_event: any, newInputValue: string, reason: string) => {
    setInputValue(newInputValue);
    // For freeSolo, update the value immediately. A "reset" puts the picked option's name in the box, not an address.
    if (freeSolo && reason !== "reset") {
      onChange(newInputValue);
    }
  };

  // Combine options with address book entries (but we don't need them in autocomplete as they're in the menu)
  const allOptions: Option[] = options;

  const endAdornment = showAddressBook && hasAddresses ? iconButton : undefined;

  return (
    <Box>
      <Autocomplete<Option | string, false, false, boolean>
        freeSolo={freeSolo}
        options={allOptions}
        value={allOptions.find((option) => option.value === value) || value}
        inputValue={inputValue}
        getOptionLabel={(option) => {
          const typedOption = option as Option | string;
          return typeof typedOption === "string" ? typedOption : typedOption.name;
        }}
        renderOption={(props, option) => {
          const typedOption = option as Option;
          return (
            <ListItem {...props} key={`${typedOption.name}-${typedOption.value}`}>
              <Grid
                container
                sx={{
                  justifyContent: "space-between",
                  width: "100%",
                }}
              >
                <Grid>
                  <Typography>{typedOption.name}</Typography>
                </Grid>
                <Grid>
                  {isAddress(typedOption.value) ? (
                    <AccountAddress address={typedOption.value} short showCopy={false} size="small" />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      {typedOption.value}
                    </Typography>
                  )}
                </Grid>
              </Grid>
            </ListItem>
          );
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={label}
            fullWidth
            variant="outlined"
            error={showError}
            helperText={showError ? errorText || "Invalid address format" : helperText}
            slotProps={{
              ...params.slotProps,

              input: {
                ...params.slotProps.input,
                endAdornment: (
                  <>
                    {params.slotProps.input.endAdornment}
                    {endAdornment}
                  </>
                ),
              },
            }}
          />
        )}
        onChange={handleAutocompleteChange}
        onInputChange={handleInputChange}
      />

      {/* Address Book Menu */}
      {menuComponent}
    </Box>
  );
};

export default AddressAutocomplete;

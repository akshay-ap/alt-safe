import { Box, Typography } from "@mui/material";
import { isAddress, zeroAddress } from "viem";
import { useChainId } from "wagmi";
import { useAddressBook } from "../../context/AddressBookContext";
import HexValue, { type HexValueSize } from "./HexValue";

interface AccountAddressProps {
  address?: `0x${string}`;
  showExplorer?: boolean;
  explorerUrl?: string;
  short?: boolean;
  size?: HexValueSize;
  showCopy?: boolean;
  /** Show the address book name for the current chain before the address. */
  showName?: boolean;
}

const AccountAddress: React.FC<AccountAddressProps> = ({
  address,
  short = false,
  size = "medium",
  showName = false,
  ...rest
}) => {
  const { findEntry } = useAddressBook();
  const chainId = useChainId();
  const name =
    showName && address && isAddress(address, { strict: false }) ? findEntry(address, chainId)?.name : undefined;
  // A plain comparison: this also renders values that are not valid addresses, which isAddressEqual would throw on.
  if (!address || address.toLowerCase() === zeroAddress) {
    return (
      <Typography component="span" variant="body2" sx={{ color: "text.secondary" }}>
        {address ? "Zero address" : "Not set"}
      </Typography>
    );
  }
  const hex = (
    <HexValue
      value={address}
      noun="address"
      explorerPath="address"
      shortenTo={short ? { head: 6, tail: 4 } : undefined}
      size={size}
      {...rest}
    />
  );
  if (!name) return hex;
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1, minWidth: 0, maxWidth: "100%" }}>
      <Typography component="span" variant="body2" sx={{ fontWeight: 500 }}>
        {name}
      </Typography>
      {hex}
    </Box>
  );
};

export default AccountAddress;

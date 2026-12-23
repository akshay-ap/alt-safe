import { Box, Divider, Paper, Stack, Typography } from "@mui/material";
import Grid from "@mui/material/Grid";
import type React from "react";
import { zeroAddress } from "viem";
import { officialVersionOf } from "../../safe-contracts/addresses/addresses";
import type { SafeStorage as SafeStorageType } from "../../utils/storageReader";
import AccountAddress from "./AccountAddress";

interface StorageFieldProps {
  label: string;
  value: React.ReactNode;
  isLast?: boolean;
}

const StorageField: React.FC<StorageFieldProps> = ({ label, value, isLast = false }) => {
  return (
    <Box sx={{ mb: isLast ? 0 : 2 }}>
      <Typography
        variant="body2"
        gutterBottom
        sx={{
          color: "text.secondary",
        }}
      >
        {label}
      </Typography>
      <Box sx={{ pl: 0.5 }}>{value}</Box>
    </Box>
  );
};

const singletonVersion = (address: string) => {
  const l2Version = officialVersionOf("singletonL2", address);
  return l2Version ? `${l2Version} (L2)` : officialVersionOf("singleton", address);
};

const OfficialAddress: React.FC<{ address?: `0x${string}`; versionOf: (address: string) => string | undefined }> = ({
  address,
  versionOf,
}) => {
  if (!address || address === zeroAddress) return <AccountAddress address={address} />;
  const version = versionOf(address);
  return (
    <>
      <AccountAddress address={address} />
      <Typography variant="caption" sx={{ display: "block", color: version ? "text.secondary" : "warning.main" }}>
        {version
          ? `Official Safe v${version} contract`
          : "Not recognized as an official Safe contract. Make sure you trust it."}
      </Typography>
    </>
  );
};

interface ItemListProps {
  title: string;
  items: `0x${string}`[];
  emptyMessage?: string;
  renderItem?: (item: `0x${string}`, index: number) => React.ReactNode;
}

const ItemList: React.FC<ItemListProps> = ({ title, items = [], emptyMessage = "No items found", renderItem }) => {
  const defaultRenderItem = (item: `0x${string}`, index: number) => (
    <Box sx={{ display: "flex", alignItems: "center", mb: 0.5 }}>
      <Typography
        variant="body2"
        sx={{
          color: "text.secondary",
          mr: 1,
        }}
      >
        #{index + 1}
      </Typography>
      <AccountAddress address={item} />
    </Box>
  );

  const renderer = renderItem || defaultRenderItem;

  return (
    <Paper
      elevation={0}
      variant="outlined"
      sx={{
        p: 2,
        borderRadius: 1,
      }}
    >
      <Typography
        variant="subtitle1"
        gutterBottom
        sx={{
          fontWeight: 500,
        }}
      >
        {title} {items.length > 0 && `(${items.length})`}
      </Typography>
      <Divider sx={{ mb: 2 }} />

      {items.length > 0 ? (
        <Box>
          {items.map((item, index) => (
            <Box key={item} sx={{ mb: index < items.length - 1 ? 2 : 0 }}>
              {renderer(item, index)}
              {index < items.length - 1 && <Divider sx={{ mt: 1.5, mb: 1.5 }} />}
            </Box>
          ))}
        </Box>
      ) : (
        <Typography
          variant="body1"
          sx={{
            color: "text.secondary",
          }}
        >
          {emptyMessage}
        </Typography>
      )}
    </Paper>
  );
};

// Fixed nullable types and optional chaining
const ViewSafeStorage: React.FC<{
  safeStorage: SafeStorageType | undefined;
}> = ({ safeStorage }) => {
  if (!safeStorage) {
    return (
      <Box sx={{ p: 2 }}>
        <Typography
          sx={{
            color: "text.secondary",
          }}
        >
          No Safe storage data available
        </Typography>
      </Box>
    );
  }

  // Make sure modules is an array, even if undefined
  const modules = safeStorage.modules || [];
  const owners = safeStorage.owners || [];

  return (
    <Box>
      <Grid container spacing={3}>
        {/* Basic Info Section */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper
            elevation={0}
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 1,
              height: "100%",
            }}
          >
            <StorageField
              label="Safe Singleton"
              value={<OfficialAddress address={safeStorage.singleton} versionOf={singletonVersion} />}
            />

            <StorageField
              label="Fallbackhandler"
              value={
                <OfficialAddress
                  address={safeStorage.fallbackHandler}
                  versionOf={(address) => officialVersionOf("fallbackHandler", address)}
                />
              }
            />

            <StorageField
              label="Threshold"
              value={
                <Typography sx={{ fontFamily: "monospace" }}>{safeStorage.threshold?.toString() || "0"}</Typography>
              }
            />

            <StorageField
              label="Safe Nonce"
              value={<Typography sx={{ fontFamily: "monospace" }}>{safeStorage.nonce?.toString() || "0"}</Typography>}
            />

            <StorageField label="Guard" value={<AccountAddress address={safeStorage.guard} />} />

            <StorageField
              label="Owner Count"
              value={
                <Typography sx={{ fontFamily: "monospace" }}>{safeStorage.ownerCount?.toString() || "0"}</Typography>
              }
              isLast
            />
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Stack spacing={3}>
            <ItemList title="Owners" items={owners} emptyMessage="No owners found" />
            <ItemList
              title="Modules"
              items={modules}
              emptyMessage="No modules enabled"
              renderItem={(module, index) => (
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <Typography
                    variant="body2"
                    sx={{
                      color: "text.secondary",
                      mr: 1,
                    }}
                  >
                    Module #{index + 1}:
                  </Typography>
                  <AccountAddress address={module} />
                </Box>
              )}
            />
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ViewSafeStorage;

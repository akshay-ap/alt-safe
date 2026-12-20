import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import CancelIcon from "@mui/icons-material/Cancel";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  IconButton,
  List,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import type React from "react";
import type { Transaction } from "../../../context/types";
import TransactionCard from "./TransactionCard";

interface SummaryProps {
  transactions: Transaction[];
  safeTransactionHash?: `0x${string}`;
  handleDeleteTransaction: (id: number) => void;
  handleMoveTransaction?: (from: number, to: number) => void;
  viewOnly?: boolean;
  expanded?: boolean;
}

const Summary: React.FC<SummaryProps> = ({
  transactions,
  handleDeleteTransaction,
  handleMoveTransaction,
  viewOnly = false,
  expanded = false,
}) => {
  if (transactions.length === 0) {
    return (
      <Typography
        sx={{
          color: "text.secondary",
          p: 2,
          textAlign: "center",
          fontStyle: "italic",
        }}
      >
        Actions you add appear here.
      </Typography>
    );
  }

  return (
    <List disablePadding>
      {transactions.map((transaction, index) => (
        <Accordion
          key={`${transaction.type}-${index}`}
          defaultExpanded={expanded}
          disableGutters
          sx={{
            mb: 1,
            "&:before": { display: "none" },
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            overflow: "hidden",
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            sx={{
              px: 2,
              borderBottom: expanded ? 1 : 0,
              borderColor: "divider",
              "&:hover": {
                bgcolor: "action.hover",
              },
            }}
          >
            <ListItemText
              primary={transaction.actionName}
              secondary={
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary",
                  }}
                >
                  {transaction.groupName}
                </Typography>
              }
              sx={{ mr: 1 }}
            />
          </AccordionSummary>

          <AccordionDetails sx={{ px: 2, py: 1, position: "relative" }}>
            <TransactionCard transaction={transaction} />
            {!viewOnly && (
              <Stack direction="row" sx={{ position: "absolute", top: 8, right: 8 }}>
                {handleMoveTransaction && index > 0 && (
                  <IconButton
                    size="small"
                    aria-label={`Move ${transaction.actionName} up`}
                    onClick={() => handleMoveTransaction(index, index - 1)}
                  >
                    <ArrowUpwardIcon fontSize="small" />
                  </IconButton>
                )}
                {handleMoveTransaction && index < transactions.length - 1 && (
                  <IconButton
                    size="small"
                    aria-label={`Move ${transaction.actionName} down`}
                    onClick={() => handleMoveTransaction(index, index + 1)}
                  >
                    <ArrowDownwardIcon fontSize="small" />
                  </IconButton>
                )}
                <IconButton
                  size="small"
                  aria-label={`Remove ${transaction.actionName} from the batch`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteTransaction(index);
                  }}
                  color="error"
                >
                  <CancelIcon fontSize="small" />
                </IconButton>
              </Stack>
            )}
          </AccordionDetails>
        </Accordion>
      ))}
    </List>
  );
};

export default Summary;

// Error codes of Safe v1.3.0 to v1.5.0 that approving or executing can hit. v1.5.0 also passes on the codes of a failed Safe settings action.
const SAFE_ERRORS: Record<string, string> = {
  GS010: "Not enough gas for the safeTxGas set under Nonce & gas",
  GS011: "The Safe does not hold enough native token to pay the gas refund",
  GS012: "The Safe could not pay the gas refund in the chosen token",
  GS013: "An action in the batch fails. Check the Safe's balances, token approvals and the action's inputs",
  GS020: "There are fewer signatures than the Safe requires",
  GS024: "The signature of an owner that is a contract was rejected by that contract",
  GS025: "An owner has not approved this transaction. The Safe's nonce may have changed since it was created",
  GS026:
    "A signature does not match this transaction or its signer is not an owner. The Safe's nonce may have changed since it was signed",
  GS030: "Only an owner of the Safe can approve a transaction",
  GS101: "The module address is not valid",
  GS102: "The module is already enabled",
  GS103: "The module is not enabled, or the previous module is wrong",
  GS201: "The threshold can't be higher than the number of owners",
  GS202: "The threshold must be at least 1",
  GS203: "The owner address is not valid",
  GS204: "The address is already an owner",
  GS205: "The address is not an owner, or the previous owner is wrong",
  GS300: "The guard is not a Safe transaction guard contract",
  GS400: "The Safe can't be its own fallback handler",
};

/** Adds the meaning of a Safe "GS…" code to a revert reason; other reasons are returned as they are. */
export const explainSafeError = (reason: string | undefined) =>
  reason && SAFE_ERRORS[reason] ? `${SAFE_ERRORS[reason]} (${reason}).` : reason;

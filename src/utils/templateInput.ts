import { type Address, BaseError, InvalidAddressError, isAddress } from "viem";
import { type TransactionSpec, ValidationType } from "../context/types";

/**
 * True when an input, filled or not, breaks a format (regex) rule of the action. Expression rules compare
 * on-chain values and stay warnings: an earlier action in the batch can provide the missing balance.
 */
export const hasFormatError = (spec: TransactionSpec, inputs: Record<string, string>) =>
  spec.onUpdateValidations.some(
    ({ type, variable, value }) =>
      type === ValidationType.regex && !new RegExp(value).test(inputs[variable.split(".")[1]]),
  );

/** Calldata encoding checks address arguments, but nothing checks the address the action is sent to. */
export const requireAddress = (address: string): Address => {
  if (!isAddress(address)) throw new InvalidAddressError({ address });
  return address;
};

export const encodingErrorMessage = (err: unknown) => {
  if (err instanceof BaseError) return err.shortMessage;
  return err instanceof Error ? err.message : "This action can't be encoded.";
};

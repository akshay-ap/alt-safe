import { describe, expect, it } from "vitest";
import type { TransactionSpec } from "../context/types";
import erc20 from "../templates/ERC20.json";
import { encodingErrorMessage, hasFormatError, requireAddress } from "./templateInput";

const transfer = erc20.actions.find((action) => action.name === "Transfer") as TransactionSpec;
const to = "0x3C46Bd45eB70E441aedeefE568C0322CFA4fE17A";

describe("hasFormatError", () => {
  it("blocks malformed and untouched inputs", () => {
    expect(hasFormatError(transfer, { tokenAddress: to, to: "0x123", value: "5" })).toBe(true);
    expect(hasFormatError(transfer, { tokenAddress: to, to, value: "abc" })).toBe(true);
    expect(hasFormatError(transfer, { tokenAddress: "", to: "", value: "" })).toBe(true);
  });

  it("does not block on expression rules such as the balance check", () => {
    expect(transfer.onUpdateValidations.some((rule) => rule.type === "expression")).toBe(true);
    expect(hasFormatError(transfer, { tokenAddress: to, to, value: "5" })).toBe(false);
  });
});

describe("requireAddress", () => {
  it("returns a valid address and throws a readable error for anything else", () => {
    expect(requireAddress(to)).toBe(to);
    for (const bad of ["", "0x123", "USDT"]) {
      let message = "";
      try {
        requireAddress(bad);
      } catch (err) {
        message = encodingErrorMessage(err);
      }
      expect(message).toBe(`Address "${bad}" is invalid.`);
    }
  });
});

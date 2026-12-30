import { zeroAddress } from "viem";
import { describe, expect, it } from "vitest";
import { describeSafeTx } from "./safeTxHints";
import { SafeOperation, type SafeTransactionParams } from "./utils";

const multiSend = "0x9641d764fc13c8B624c04430C7356C1C7C8102e2";
const other = "0x3C46Bd45eB70E441aedeefE568C0322CFA4fE17A";
const xdai = { symbol: "xDAI", decimals: 18 };

const base: SafeTransactionParams = {
  to: other,
  value: 1500000000000000001n,
  data: "0x",
  operation: SafeOperation.CALL,
  safeTxGas: 0n,
  baseGas: 0n,
  gasPrice: 0n,
  gasToken: zeroAddress,
  refundReceiver: zeroAddress,
  nonce: 0n,
};
const describeTx = (changes: object) => describeSafeTx({ ...base, ...changes }, xdai, multiSend);

describe("describeSafeTx", () => {
  it("shows the exact value in the network's own currency", () => {
    expect(describeTx({}).value?.text).toBe("1.500000000000000001 xDAI");
  });

  it("warns about a delegatecall unless it goes to this network's MultiSendCallOnly", () => {
    expect(describeTx({}).operation).toEqual({ text: "Call" });
    const operation = SafeOperation.DELEGATE_CALL;
    expect(describeTx({ operation, to: multiSend.toLowerCase() }).operation?.isWarning).toBeUndefined();
    expect(describeTx({ operation }).operation?.isWarning).toBe(true);
    expect(describeTx({ operation: "0x1" }).operation?.isWarning).toBe(true);
    expect(describeSafeTx({ ...base, operation }, xdai, undefined).operation?.isWarning).toBe(true);
  });

  it("warns about a gas refund and says who gets it", () => {
    expect(describeTx({}).gasPrice?.isWarning).toBeUndefined();
    expect(describeTx({ gasPrice: 1n })).toMatchObject({
      gasPrice: { isWarning: true },
      gasToken: { text: "Refund paid in xDAI" },
      refundReceiver: { text: "Refund goes to the account that executes" },
    });
    expect(describeTx({ gasPrice: 1n, refundReceiver: other }).refundReceiver?.isWarning).toBe(true);
  });

  it("reads typed text and gives no hint while it isn't a number", () => {
    expect(describeTx({ value: "1000000000000000000", operation: "1" })).toMatchObject({
      value: { text: "1 xDAI" },
      operation: { isWarning: true },
    });
    const halfTyped = describeTx({ value: "1.5", operation: "x", gasPrice: "abc", to: "" });
    expect(halfTyped).toEqual({ value: undefined, operation: undefined });
  });
});

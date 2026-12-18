import { describe, expect, it } from "vitest";
import { createBigIntParser } from "./parser";

const evaluate = (expr: string, values: Record<string, any> = {}) => createBigIntParser().parse(expr).evaluate(values);

describe("createBigIntParser", () => {
  it("evaluates the expressions templates use", () => {
    const context = { balance: "5000000", decimals: 6, maxRedeem: "10" };
    const inputs = { shares: "7", payableAmount: "0" };
    expect(evaluate("context.balance / pow(10, context.decimals)", { context })).toBe(5);
    expect(evaluate("bigIntLte(inputs.shares, context.maxRedeem)", { context, inputs })).toBe(true);
    expect(evaluate("inputs.payableAmount > 0", { inputs })).toBe(false);
  });

  it("blocks prototype access and unregistered functions", () => {
    expect(() => evaluate("inputs.__proto__", { inputs: {} })).toThrow();
    expect(() => evaluate("inputs.constructor", { inputs: {} })).toThrow();
    expect(() => evaluate("f()", { f: () => 1 })).toThrow();
  });

  it("rejects assignment and function definitions", () => {
    expect(() => evaluate("x = 1")).toThrow();
    expect(() => evaluate("f(a) = a")).toThrow();
  });

  it("checks Safe owners and derives the linked-list predecessor", () => {
    const owners = ["0x00000000000000000000000000000000000000Aa", "0x00000000000000000000000000000000000000bB"];
    const context = { owners, ownerCount: owners.length };
    expect(evaluate("prevAddress(context.owners, inputs.o)", { context, inputs: { o: owners[0] } })).toBe(
      "0x0000000000000000000000000000000000000001",
    );
    expect(evaluate("prevAddress(context.owners, inputs.o)", { context, inputs: { o: owners[1].toLowerCase() } })).toBe(
      owners[0],
    );
    expect(() => evaluate("prevAddress(context.owners, inputs.o)", { context, inputs: { o: "0x01" } })).toThrow();
    expect(evaluate("not includesAddress(context.owners, inputs.o)", { context, inputs: { o: owners[1] } })).toBe(
      false,
    );
    expect(evaluate("includesAddress(context.owners, inputs.o)", { context: {}, inputs: { o: owners[1] } })).toBe(
      false,
    );
    expect(evaluate("inRange(inputs.t, 1, context.ownerCount)", { context, inputs: { t: "2" } })).toBe(true);
    for (const t of ["0", "3", "", "1.5", "-1"]) {
      expect(evaluate("inRange(inputs.t, 1, context.ownerCount)", { context, inputs: { t } })).toBe(false);
    }
    // Safe state not loaded yet: fails instead of throwing.
    expect(evaluate("inRange(inputs.t, 1, context.ownerCount + 1)", { context: {}, inputs: { t: "1" } })).toBe(false);
  });
});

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
});

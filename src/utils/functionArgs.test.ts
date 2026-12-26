import { type AbiFunction, encodeFunctionData, parseAbiItem } from "viem";
import { describe, expect, it } from "vitest";
import { parseFunctionArg } from "./functionArgs";

const encode = (signature: string, values: string[]) => {
  const fn = parseAbiItem(signature) as AbiFunction;
  const args = fn.inputs.map((input, i) => parseFunctionArg(input, values[i] ?? ""));
  return encodeFunctionData({ abi: [fn], functionName: fn.name, args });
};

describe("parseFunctionArg", () => {
  it("encodes scalars, arrays and tuples", () => {
    expect(encode("function f(uint256 a, bool b)", ["5", "false"])).toBe(
      encodeFunctionData({ abi: [parseAbiItem("function f(uint256 a, bool b)")], args: [5n, false] }),
    );
    const owner = "0x0000000000000000000000000000000000000001";
    expect(encode("function g(uint256[] a, (address o, bytes d) t)", ['["1", 2]', `["${owner}", "abcd"]`])).toBe(
      encodeFunctionData({
        abi: [parseAbiItem("function g(uint256[] a, (address o, bytes d) t)")],
        args: [[1n, 2n], { o: owner, d: "0xabcd" }],
      }),
    );
  });

  it("rejects input that used to encode silently", () => {
    expect(() => encode("function f(uint256 a)", [""])).toThrow("expected a value");
    expect(() => encode("function f(uint256 a)", ["1.5"])).toThrow("whole number");
    expect(() => encode("function f(bool b)", ["yes"])).toThrow("true or false");
    expect(() => encode("function f(uint256[] a)", ["[1"])).toThrow("JSON array");
    expect(() => encode("function f(uint256[] a)", ["[1e30]"])).toThrow("whole number");
    expect(() => encode("function f(bytes d)", ["0xabc"])).toThrow("whole bytes");
    expect(() => encode("function f(address a)", ["0x1234"])).toThrow();
  });

  it("keeps strings as typed, empty included", () => {
    expect(parseFunctionArg({ name: "s", type: "string" }, " ")).toBe(" ");
  });
});

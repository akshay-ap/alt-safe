import { createPublicClient, custom, encodeAbiParameters, encodeErrorResult, type Hex, toHex } from "viem";
import { describe, expect, it } from "vitest";
import { simulateSafeTx } from "./simulateSafeTx";

const SAFE = "0xc2928299072b9918a6d62a2309b18b71b0c2fbe5";
const MODULE_ENTRY = "0xb34ee8d8c23f94232cf7706be46b17971e2143f29782a27c57975985284d0aad";
const call = { to: SAFE, value: 0n, data: "0x", operation: 0 } as const;

const simulate = async (success: boolean, returnData: Hex) => {
  let params: any;
  const request = async (req: { params: unknown }) => {
    params = req.params;
    return encodeAbiParameters([{ type: "bool" }, { type: "bytes" }], [success, returnData]);
  };
  const result = await simulateSafeTx(createPublicClient({ transport: custom({ request }) }), SAFE, call);
  return { result, params };
};

describe("simulateSafeTx", () => {
  it("only overrides the Safe's modules entry of the caller", async () => {
    const { result, params } = await simulate(true, "0x");
    expect(result).toEqual({ success: true });
    expect(params[0].from.toLowerCase()).toBe("0x5afe000000000000000000000000000000000001");
    // keccak256(caller, slot 1): the Safe's modules mapping, checked against Safe 1.3.0, 1.4.1 and 1.5.0.
    expect(params[2]).toEqual({ [SAFE]: { stateDiff: { [MODULE_ENTRY]: toHex(1n, { size: 32 }) } } });
  });

  it("returns the revert reason, or none when the data has no readable one", async () => {
    const gs205 = encodeErrorResult({
      abi: [{ type: "error", name: "Error", inputs: [{ name: "message", type: "string" }] }],
      errorName: "Error",
      args: ["GS205"],
    });
    expect((await simulate(false, gs205)).result).toEqual({ success: false, reason: "GS205" });
    for (const data of ["0x", "0x12345678"] as const)
      expect((await simulate(false, data)).result).toEqual({ success: false, reason: undefined });
  });
});

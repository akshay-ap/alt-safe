import { describe, expect, it } from "vitest";
import { explainSafeError } from "./safeErrors";

describe("explainSafeError", () => {
  it("explains a Safe error code and keeps the code", () => {
    expect(explainSafeError("GS026")).toMatch(/nonce may have changed.*\(GS026\)\.$/);
  });

  it("returns any other reason unchanged", () => {
    expect(explainSafeError("ERC20: transfer amount exceeds balance")).toBe("ERC20: transfer amount exceeds balance");
    expect(explainSafeError("GS999")).toBe("GS999");
    expect(explainSafeError(undefined)).toBeUndefined();
  });
});

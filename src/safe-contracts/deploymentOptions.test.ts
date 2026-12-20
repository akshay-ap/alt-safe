import { describe, expect, it } from "vitest";
import { getSafeDeployment, SAFE_MODULE_SETUP_ADDRESS, SafeVersion } from "./addresses/addresses";
import { findDeploymentOption, getDeploymentOptions, nonCanonicalSetup } from "./deploymentOptions";

const SEPOLIA = 11155111;
const OP_SEPOLIA = 11155420;

describe("getDeploymentOptions", () => {
  it("offers every Safe version, newest first", () => {
    const options = getDeploymentOptions(SEPOLIA);
    expect(options.map((option) => option.id)).toEqual([SafeVersion.V1_5_0, SafeVersion.V1_4_1, SafeVersion.V1_3_0]);
    expect(options.map((option) => option.label)).toEqual(["v1.5.0", "v1.4.1", "v1.3.0"]);
  });

  it("resolves chain-specific addresses", () => {
    const option = findDeploymentOption(getDeploymentOptions(OP_SEPOLIA), SafeVersion.V1_3_0);
    expect(option?.deployment).toEqual(getSafeDeployment(SafeVersion.V1_3_0, OP_SEPOLIA));
  });
});

describe("findDeploymentOption", () => {
  it("returns undefined for an unknown id", () => {
    expect(findDeploymentOption(getDeploymentOptions(SEPOLIA), "0.0.0" as SafeVersion)).toBeUndefined();
  });
});

describe("nonCanonicalSetup", () => {
  const deployment = getSafeDeployment(SafeVersion.V1_4_1, SEPOLIA);
  const official = {
    singleton: deployment.singletonL2.toLowerCase(),
    fallbackHandler: deployment.fallbackHandler,
    setupModulesAddress: SAFE_MODULE_SETUP_ADDRESS,
    hasModules: true,
  };
  const other = "0x000000000000000000000000000000000000dEaD";

  it("accepts the official addresses in any letter case", () => {
    expect(nonCanonicalSetup(deployment, true, official)).toEqual([]);
  });

  it("lists every changed address and checks the singleton of the chosen kind", () => {
    expect(
      nonCanonicalSetup(deployment, false, { ...official, fallbackHandler: "", setupModulesAddress: other }),
    ).toEqual([
      ["Singleton", official.singleton],
      ["Fallback handler", ""],
      ["Module setup", other],
    ]);
  });

  it("ignores the module setup address when no modules are enabled", () => {
    expect(nonCanonicalSetup(deployment, true, { ...official, setupModulesAddress: other, hasModules: false })).toEqual(
      [],
    );
  });
});

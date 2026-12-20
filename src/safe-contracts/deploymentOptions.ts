import {
  getSafeDeployment,
  SAFE_MODULE_SETUP_ADDRESS,
  SAFE_VERSIONS,
  type SafeDeployment,
  type SafeVersion,
} from "./addresses/addresses";

export type DeploymentOptionId = SafeVersion;

export type DeploymentOption = {
  id: DeploymentOptionId;
  label: string;
  deployment: SafeDeployment;
};

/** The official deployment of each Safe version on the chain. */
export const getDeploymentOptions = (chainId: number): DeploymentOption[] =>
  SAFE_VERSIONS.map((version) => ({
    id: version,
    label: `v${version}`,
    deployment: getSafeDeployment(version, chainId),
  }));

export const findDeploymentOption = (options: DeploymentOption[], id: DeploymentOptionId) =>
  options.find((option) => option.id === id);

type SetupChoice = {
  singleton: string;
  fallbackHandler: string;
  setupModulesAddress: string;
  hasModules: boolean;
};

/** The setup addresses that differ from the official deployment, as [label, address] pairs. */
export const nonCanonicalSetup = (
  deployment: SafeDeployment,
  useSingletonL2: boolean,
  { singleton, fallbackHandler, setupModulesAddress, hasModules }: SetupChoice,
): [string, string][] => {
  const expected: [string, string, string][] = [
    [
      useSingletonL2 ? "Singleton (L2)" : "Singleton",
      singleton,
      useSingletonL2 ? deployment.singletonL2 : deployment.singleton,
    ],
    ["Fallback handler", fallbackHandler, deployment.fallbackHandler],
  ];
  // The module setup contract is only delegate-called when modules are enabled at creation.
  if (hasModules) expected.push(["Module setup", setupModulesAddress, SAFE_MODULE_SETUP_ADDRESS]);
  return expected
    .filter(([, value, canonical]) => value.toLowerCase() !== canonical.toLowerCase())
    .map(([label, value]) => [label, value]);
};

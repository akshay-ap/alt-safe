import { describe, expect, it } from "vitest";
import { CANONICAL_DEPLOYMENTS, SafeVersion } from "../safe-contracts/addresses/addresses";
import {
  buildSignatureBytes,
  calculateInitData,
  calculateSafeTransactionHash,
  domainSeparator,
  getProxyAddress,
  type SafeSignature,
  type SafeTransactionParams,
} from "./utils";

// Expected values were read from the canonical Safe contracts (bytecode matching the safe-deployments
// codeHash, placed at the canonical addresses) on a local chain with chainId 1. They are not derived from this code.
const owners = [
  "0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf",
  "0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF",
  "0x6813Eb9362372EEF6200f3b1dbC3f819671cBA69",
] as const;

const tx: SafeTransactionParams = {
  to: "0x000000000000000000000000000000000000dEaD",
  value: 10n ** 18n,
  data: "0xa9059cbb000000000000000000000000000000000000000000000000000000000000beef0000000000000000000000000000000000000000000000000000000000000064",
  operation: 1,
  safeTxGas: 50000n,
  baseGas: 21000n,
  gasPrice: 7n,
  gasToken: "0x6B175474E89094C44Da98b954EedeAC495271d0F",
  refundReceiver: "0x000000000000000000000000000000000000bEEF",
  nonce: 5n,
};

// Safe deployed by each version's factory with createProxyWithNonce(singleton, setup(owners, 2, handler), 42).
const vectors = {
  [SafeVersion.V1_3_0]: {
    safe: "0x3263BC3a84976E1EB31248c68b2310CB851A993e",
    domain: "0xda48c9a8cade568c611f73b123dbccf074686b1e62657abf5e425a9c5fb94069",
    txHash: "0xc5d41dc4febc6f0da86c86f54b3ac235cde97d6ee39ddc3531db2ee8fbfeb5bb",
  },
  [SafeVersion.V1_4_1]: {
    safe: "0x032C3580018a413fE8806e01b1Ac3D5b6B376118",
    domain: "0x6bf1abd18c1708d330ccc915d89d103aedd6314ad383f2c71ed794af3861719d",
    txHash: "0x13c6256c52380beca1879440f74099a24df1817cd61601c433f5aaaf4e494d0a",
  },
  [SafeVersion.V1_5_0]: {
    safe: "0x50E57F9f795014AC9f640eCE6C308D46ffF0Ae45",
    domain: "0xe6056c41c892e25ea461aac55e0beac58e265bfe9dec98bb03e2cba35344ec8b",
    txHash: "0xf056adac745c66a78301c0fe27c4028a09d20af01d9600e935fae6df1b25efac",
  },
} as const;

describe.each(Object.entries(vectors))("Safe %s reference values", (_version, { safe, domain, txHash }) => {
  it("domainSeparator matches Safe.domainSeparator()", () => {
    expect(domainSeparator(1n, safe)).toBe(domain);
  });

  it("calculateSafeTransactionHash matches Safe.getTransactionHash()", () => {
    expect(calculateSafeTransactionHash(tx, safe, 1)).toBe(txHash);
  });
});

describe("getProxyAddress", () => {
  it("predicts the address SafeProxyFactory 1.4.1 deploys", () => {
    const { singleton, proxyFactory, fallbackHandler } = CANONICAL_DEPLOYMENTS[SafeVersion.V1_4_1];
    // No creation code passed: the bundled SafeProxy bytecode equals the 1.4.1 factory's proxyCreationCode().
    const predicted = getProxyAddress(proxyFactory, singleton, calculateInitData([...owners], 2, fallbackHandler), 42n);
    expect(predicted).toBe(vectors[SafeVersion.V1_4_1].safe);
  });
});

describe("buildSignatureBytes", () => {
  // Owners of a 4-of-4 Safe 1.5.0; these bytes executed its transaction (same layout worked on 1.3.0 and 1.4.1).
  const ecdsa: SafeSignature = {
    signer: "0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf",
    data: "0xcc2dadd8d7e3eedffae9389bde8ee133e25bb611a2b651a5cd3262d83f83e8a36169c25b10c2992b8020f834c8d3dbac4e5e4f27e115908ba8119bed13c0a6711b",
  };
  const approval: SafeSignature = {
    signer: "0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF",
    data: "0x0000000000000000000000002B5AD5c4795c026514f8317c7a215E218DcCD6cF000000000000000000000000000000000000000000000000000000000000000001",
  };
  const contractA: SafeSignature = {
    signer: "0x4929c277db47d4bdacba24934ae3279d97f5f00b",
    data: "0xdeadbeefcafe",
    dynamic: true,
  };
  const contractB: SafeSignature = {
    signer: "0x922085a73a325b6c68df76f0df5b32ad38247756",
    data: `0x${"ab".repeat(70)}`,
    dynamic: true,
  };
  const expected = `0x${[
    // approval (v=1), owner 0x2B5A…
    `${"0".repeat(24)}2B5AD5c4795c026514f8317c7a215E218DcCD6cF${"0".repeat(64)}01`,
    // contract signature 0x4929…: verifier, offset 4 * 65 = 0x104, type 0
    `${"0".repeat(24)}4929c277db47d4bdacba24934ae3279d97f5f00b${"104".padStart(64, "0")}00`,
    // ECDSA, owner 0x7E5F…
    ecdsa.data.slice(2),
    // contract signature 0x9220…: offset 0x104 + 32 + 6 = 0x12a
    `${"0".repeat(24)}922085a73a325b6c68df76f0df5b32ad38247756${"12a".padStart(64, "0")}00`,
    `${"6".padStart(64, "0")}deadbeefcafe`,
    `${"46".padStart(64, "0")}${"ab".repeat(70)}`,
  ].join("")}`;

  it("sorts by signer and appends contract signatures with their offsets", () => {
    expect(buildSignatureBytes([contractB, ecdsa, contractA, approval])).toBe(expected);
    expect(buildSignatureBytes([approval, contractA, ecdsa, contractB])).toBe(expected);
  });
});

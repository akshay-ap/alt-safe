import { type Address, isAddress, isAddressEqual } from "viem";
import type { AddressBookEntry } from "../context/AddressBookContext";
import { ALL_CHAINS } from "./addressBookChain";

export type CsvParseResult = { ok: true; entries: AddressBookEntry[] } | { ok: false; error: string };

const REQUIRED_HEADERS = ["address", "name", "chainid"] as const;

const parseRow = (values: string[], index: Record<(typeof REQUIRED_HEADERS)[number], number>) => {
  const address = values[index.address];
  const name = values[index.name];
  const chainId = values[index.chainid];
  // 0 is ALL_CHAINS, so an empty cell must not silently become it.
  if (!address || !isAddress(address) || !name || !/^\d+$/.test(chainId ?? "")) return undefined;
  return { address: address as Address, name: name.replace(/^'(?=[=+\-@\t\r])/, ""), chainId: Number(chainId) };
};

// shortcut: no line breaks inside quoted fields, enough for address book exports.
const splitCsvLine = (line: string) => {
  const cells = [""];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') cells[cells.length - 1] += line[i++];
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) cells.push("");
    else cells[cells.length - 1] += char;
  }
  return cells.map((cell) => cell.trim());
};

/** Parses the Safe{Wallet}-compatible address book export: address, name, chainId columns in any order. */
export const parseAddressBookCsv = (text: string): CsvParseResult => {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return { ok: false, error: "The CSV file is empty." };

  const headers = splitCsvLine(lines[0]).map((header) => header.toLowerCase());
  const missing = REQUIRED_HEADERS.filter((header) => !headers.includes(header));
  if (missing.length > 0) {
    return { ok: false, error: `The CSV needs the columns address, name and chainId. Missing: ${missing.join(", ")}.` };
  }

  const index = Object.fromEntries(REQUIRED_HEADERS.map((header) => [header, headers.indexOf(header)])) as Record<
    (typeof REQUIRED_HEADERS)[number],
    number
  >;
  const entries = lines
    .slice(1)
    .map((line) => parseRow(splitCsvLine(line), index))
    .filter((entry): entry is AddressBookEntry => entry !== undefined);

  return entries.length > 0
    ? { ok: true, entries }
    : { ok: false, error: "No valid rows found. Each row needs an address, a name and a numeric chain ID." };
};

// A leading = + - @ makes spreadsheets run the cell as a formula; the ' prefix keeps it text.
const csvText = (value: string) => `"${value.replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

export const toAddressBookCsv = (entries: AddressBookEntry[]) =>
  ["address,name,chainId", ...entries.map((entry) => `${entry.address},${csvText(entry.name)},${entry.chainId}`)].join(
    "\n",
  );

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const chainsOverlap = (a: number, b: number) => a === b || a === ALL_CHAINS || b === ALL_CHAINS;

/** Adds imported entries without relabelling saved contacts or reusing a name for another address on the same chain. */
export const mergeAddressBook = (book: AddressBookEntry[], incoming: AddressBookEntry[]) => {
  const merged = [...book];
  let skipped = 0;
  for (const entry of incoming) {
    const clash = merged.some(
      (saved) =>
        (isAddressEqual(saved.address, entry.address) && saved.chainId === entry.chainId) ||
        (sameName(saved.name, entry.name) &&
          !isAddressEqual(saved.address, entry.address) &&
          chainsOverlap(saved.chainId, entry.chainId)),
    );
    if (clash) skipped++;
    else merged.push(entry);
  }
  return { merged, skipped };
};

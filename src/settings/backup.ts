import { type Address, isAddress, isHash, isHex } from "viem";
import { STORAGE_KEY, WALLET_STORAGE_KEY } from "../constants";

type Entry = Record<string, any>;
type ListSpec = { noun: string; isValid: (entry: Entry) => boolean; id: (entry: Entry) => string };

const isAnyAddress = (value: unknown): value is Address =>
  typeof value === "string" && isAddress(value, { strict: false });
const isText = (value: unknown) => typeof value === "string";
const isOptionalText = (value: unknown) => value === undefined || isText(value);
const isAction = (action: Entry | null) =>
  isAnyAddress(action?.to) && isText(action.actionName) && /^\d+$/.test(String(action.value)) && isHex(action.data);

// RPC URLs are left out: they often hold an API key, and a backup from someone else must not choose the node to trust.
const LISTS: Record<string, ListSpec> = {
  [STORAGE_KEY.SAFE_ACCOUNTS]: {
    noun: "Safes",
    isValid: (safe) =>
      isAnyAddress(safe.address) &&
      Array.isArray(safe.chainIds) &&
      isOptionalText(safe.name) &&
      (safe.labels === undefined || (Array.isArray(safe.labels) && safe.labels.every(isText))),
    id: (safe) => safe.address.toLowerCase(),
  },
  [STORAGE_KEY.ADDRESS_BOOK]: {
    noun: "contacts",
    isValid: (contact) => isAnyAddress(contact.address) && isText(contact.name) && Number.isInteger(contact.chainId),
    id: (contact) => `${contact.chainId}:${contact.address.toLowerCase()}`,
  },
  [STORAGE_KEY.DRAFT_TRANSACTIONS]: {
    noun: "drafts",
    isValid: (draft) =>
      isText(draft.id) &&
      isText(draft.name) &&
      isAnyAddress(draft.safeAccount) &&
      Array.isArray(draft.transactions) &&
      draft.transactions.every(isAction),
    id: (draft) => draft.id,
  },
  [STORAGE_KEY.SAFE_TRANSACTIONS]: {
    noun: "history entries",
    isValid: (tx) =>
      isAnyAddress(tx.safeAccount) &&
      isHash(tx.transactionHash) &&
      isOptionalText(tx.status) &&
      tx.safeTransactionParams?.nonce != null,
    id: (tx) => tx.transactionHash,
  },
};

const storageKey = (key: string) => `${WALLET_STORAGE_KEY}.${key}`;

// Entries are copied as stored (wagmi writes bigints as tagged JSON), so nothing is lost on the way.
const readList = (key: string): Entry[] => {
  const list = JSON.parse(localStorage.getItem(storageKey(key)) ?? "[]");
  if (!Array.isArray(list)) throw new Error(`The saved ${LISTS[key].noun} in this browser can't be read.`);
  return list;
};

export const createBackup = (): string =>
  JSON.stringify(
    { app: "alt-safe", version: 1, ...Object.fromEntries(Object.keys(LISTS).map((key) => [key, readList(key)])) },
    null,
    2,
  );

const parseBackup = (text: string): Entry => {
  let backup: Entry | null = null;
  try {
    backup = JSON.parse(text);
  } catch {}
  if (backup?.app !== "alt-safe") throw new Error("This file is not an ALT Safe backup.");
  if (backup.version !== 1) throw new Error("This backup was made by a newer version of ALT Safe.");
  return backup;
};

/** Adds what is missing here and never changes what is already saved; a Safe saved in both gets the networks of both. */
const mergeList = (saved: Entry[], incoming: Entry[], id: ListSpec["id"]) => {
  const merged = [...saved];
  for (const entry of incoming) {
    const index = merged.findIndex((candidate) => id(candidate) === id(entry));
    const existing = merged[index];
    if (!existing) merged.push(entry);
    else if (existing.chainIds)
      merged[index] = { ...existing, chainIds: [...new Set([...existing.chainIds, ...entry.chainIds])] };
  }
  return merged;
};

/** Merges a backup into this browser's data and says what was added. The app must reload to show it. */
export const restoreBackup = (text: string): string => {
  const backup = parseBackup(text);
  let skipped = 0;
  const results = Object.entries(LISTS).map(([key, { noun, isValid, id }]) => {
    const entries: Entry[] = Array.isArray(backup[key]) ? backup[key] : [];
    const valid = entries.filter((entry) => entry && isValid(entry));
    skipped += entries.length - valid.length;
    const saved = readList(key);
    const merged = mergeList(saved, valid, id);
    return { key, merged, summary: `${noun} ${merged.length - saved.length}` };
  });
  // Written only once every list has been read, so an error above changes nothing.
  for (const { key, merged } of results) localStorage.setItem(storageKey(key), JSON.stringify(merged));
  const added = `Added: ${results.map(({ summary }) => summary).join(", ")}.`;
  return skipped ? `${added} Damaged entries skipped: ${skipped}.` : added;
};

import { WALLET_STORAGE_KEY } from "../constants";

// The app's own keys plus what wagmi and the Coinbase Wallet SDK store. Prefixes, not
// localStorage.clear(), so other apps on a shared origin (e.g. an IPFS gateway) keep their data.
const APP_KEY = new RegExp(`^(${WALLET_STORAGE_KEY}\\.|wagmi\\.|-CBWSDK:|-walletlink:|openDraftId$)`);

export const clearAppData = () => {
  for (const key of Object.keys(localStorage)) if (APP_KEY.test(key)) localStorage.removeItem(key);
};

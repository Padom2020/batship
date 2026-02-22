// Stellar Soroban contract interaction

import { Client } from "../contracts/dist/index.js";

export const TESTNET_CONFIG = {
  contractId: "CCHFSPDMDFKL5L5LHMKTNYNNDY2DYVNACVWNTYBJSYUZSGVXLMVYNXPW",
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org:443",
};

/**
 * Wait for wallet to be available.
 * Wallets inject themselves asynchronously, so we need to poll.
 */
async function waitForWallet(maxAttempts = 100) {
  console.log("🔍 Starting wallet detection...");

  for (let i = 0; i < maxAttempts; i++) {
    if (i === 0) {
      const walletLikeKeys = Object.keys(window).filter((k) =>
        ["wallet", "stellar", "freighter", "provider", "__"].some((kw) =>
          k.toLowerCase().includes(kw)
        )
      );
      console.log("Wallet-like keys found:", walletLikeKeys);
    }

    if (window.freighter) return window.freighter;
    if (window.stellar) return window.stellar;
    if (window.__stellar__) return window.__stellar__;
    if (window.StellarWallet) return window.StellarWallet;
    if (window.xrpl?.stellar) return window.xrpl.stellar;

    for (const key of Object.keys(window)) {
      try {
        const obj = window[key];
        if (obj && typeof obj === "object" && typeof obj.getPublicKey === "function") {
          console.log(`✓ Found wallet-like object at window.${key}`);
          return obj;
        }
      } catch (_) {}
    }

    if (i % 20 === 0) console.log(`⏳ Checking for wallet... (${i}/${maxAttempts})`);
    await new Promise((r) => setTimeout(r, 50));
  }

  console.log("❌ No wallet found after 10 seconds");
  return null;
}

/**
 * Detect and connect to a Stellar wallet (Freighter or compatible).
 */
export async function connectWallet() {
  console.log("🔍 Searching for Stellar wallet...");

  const walletApi = await waitForWallet(50);

  if (!walletApi) {
    throw new Error(
      "No Stellar wallet detected. Please install Freighter or another Stellar wallet and refresh the page."
    );
  }

  let walletName = "Unknown Wallet";
  if (window.freighter === walletApi) walletName = "Freighter";
  else if (window.stellar === walletApi) walletName = "Stellar Wallet";
  else if (window.__stellar__ === walletApi) walletName = "Stellar Extension";

  console.log(`✓ Found ${walletName}`);

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error(`${walletName} connection timeout`)), 10000)
  );

  const publicKey = await Promise.race([walletApi.getPublicKey(), timeoutPromise]);

  if (!publicKey) throw new Error(`${walletName} returned no public key`);

  console.log(`✓ Connected to ${walletName}: ${publicKey.slice(0, 10)}...`);
  return walletApi;
}

/**
 * Build a contract Client wired to the player's wallet for signing.
 */
function getContractClient(wallet, config) {
  return new Client({
    contractId: config.contractId,
    networkPassphrase: config.networkPassphrase,
    rpcUrl: config.rpcUrl,
    publicKey: undefined,
    signTransaction: async (xdr) => {
      return wallet.signTransaction(xdr, {
        networkPassphrase: config.networkPassphrase,
      });
    },
  });
}

/**
 * Create a new game on-chain with two players and their board commitments.
 * Returns the game ID (contract-assigned string).
 */
export async function submitCommitment(wallet, config, player1, player2, commitment1Hex, commitment2Hex) {
  console.log("// Creating game on-chain...");

  const client = getContractClient(wallet, config);

  const tx = await client.create_game({
    player1,
    player2,
    commitment1: Buffer.from(commitment1Hex.replace(/^0x/, ""), "hex"),
    commitment2: Buffer.from(commitment2Hex.replace(/^0x/, ""), "hex"),
  });

  const result = await tx.signAndSend();
  const gameId = result.result;

  console.log("✓ Game created on-chain, gameId:", gameId);
  return gameId;
}

/**
 * Submit a move (coordinate) to the contract.
 * Returns the updated game state string from the contract.
 */
export async function submitMove(wallet, config, attacker, coordinate) {
  console.log(`// Submitting move to contract: coord=${coordinate}`);

  const client = getContractClient(wallet, config);

  const tx = await client.submit_move({ attacker, coordinate });
  const result = await tx.signAndSend();

  console.log("✓ Move recorded on-chain");
  return result.result;
}

/**
 * Verify a ZK proof on-chain and record the hit/miss result.
 * Returns the updated game state string from the contract.
 */
export async function verifyResponse(wallet, config, defender, coordinate, result, proofHex) {
  console.log("// Verifying ZK proof on-chain...");

  const client = getContractClient(wallet, config);

  const tx = await client.verify_response({
    defender,
    coordinate,
    result,
    proof: Buffer.from(proofHex.replace(/^0x/, ""), "hex"),
  });

  const res = await tx.signAndSend();

  console.log("✓ Proof verified on-chain");
  return res.result;
}

/**
 * Check if there is a winner for the current game.
 * Returns the winner's address, or null if the game is still ongoing.
 */
export async function checkWin(wallet, config) {
  console.log("// Checking win condition...");

  const client = getContractClient(wallet, config);
  const tx = await client.check_win();
  const result = await tx.signAndSend();

  return result.result ?? null;
}

import { Client } from "../contracts/dist/index.js";

export const TESTNET_CONFIG = {
  contractId: "CCHFSPDMDFKL5L5LHMKTNYNNDY2DYVNACVWNTYBJSYUZSGVXLMVYNXPW",
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org:443",
};

async function waitForWallet(maxAttempts = 100) {
  for (let i = 0; i < maxAttempts; i++) {
    if (window.freighter) return window.freighter;
    if (window.stellar) return window.stellar;
    if (window.__stellar__) return window.__stellar__;
    if (window.StellarWallet) return window.StellarWallet;
    if (window.xrpl?.stellar) return window.xrpl.stellar;

    for (const key of Object.keys(window)) {
      try {
        const obj = window[key];
        if (obj && typeof obj === "object" && typeof obj.getPublicKey === "function") return obj;
      } catch (_) {}
    }

    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
}

function getContractClient(wallet, config) {
  return new Client({
    contractId: config.contractId,
    networkPassphrase: config.networkPassphrase,
    rpcUrl: config.rpcUrl,
    publicKey: undefined,
    signTransaction: (xdr) => wallet.signTransaction(xdr, { networkPassphrase: config.networkPassphrase }),
  });
}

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
  console.log("✓ Game created on-chain:", result.result);
  return result.result;
}

export async function submitMove(wallet, config, attacker, coordinate) {
  console.log(`// Submitting move: coord=${coordinate}`);
  const client = getContractClient(wallet, config);
  const tx = await client.submit_move({ attacker, coordinate });
  const result = await tx.signAndSend();
  console.log("✓ Move recorded on-chain");
  return result.result;
}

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

export async function checkWin(wallet, config) {
  const client = getContractClient(wallet, config);
  const tx = await client.check_win();
  const result = await tx.signAndSend();
  return result.result ?? null;
}

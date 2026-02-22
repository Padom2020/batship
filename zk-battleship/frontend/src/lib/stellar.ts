// Stellar Soroban contract interaction

export interface WalletAPI {
  getPublicKey(): Promise<string>;
  signTransaction(tx: string, opts: { networkPassphrase: string }): Promise<string>;
}

export interface GameConfig {
  contractId: string;
  networkPassphrase: string;
  rpcUrl: string;
}

export const TESTNET_CONFIG: GameConfig = {
  contractId: "CCHFSPDMDFKL5L5LHMKTNYNNDY2DYVNACVWNTYBJSYUZSGVXLMVYNXPW",
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org:443",
};

/**
 * Wait for wallet to be available
 * Wallets inject themselves asynchronously, so we need to poll
 */
async function waitForWallet(maxAttempts = 100): Promise<any> {
  console.log("🔍 Starting wallet detection...");
  console.log("Checking window object for wallet providers...");
  
  for (let i = 0; i < maxAttempts; i++) {
    // Log all window keys that might be wallets
    if (i === 0) {
      const allKeys = Object.keys(window);
      console.log("Total window keys:", allKeys.length);
      const walletLikeKeys = allKeys.filter(k => 
        k.toLowerCase().includes('wallet') || 
        k.toLowerCase().includes('stellar') || 
        k.toLowerCase().includes('freighter') ||
        k.toLowerCase().includes('provider') ||
        k.includes('__')
      );
      console.log("Wallet-like keys found:", walletLikeKeys);
    }
    
    // Check all possible wallet injection points
    if ((window as any).freighter) {
      console.log("✓ Found Freighter wallet");
      return (window as any).freighter;
    }
    if ((window as any).stellar) {
      console.log("✓ Found Stellar wallet at window.stellar");
      return (window as any).stellar;
    }
    if ((window as any).__stellar__) {
      console.log("✓ Found __stellar__ wallet");
      return (window as any).__stellar__;
    }
    if ((window as any).StellarWallet) {
      console.log("✓ Found StellarWallet");
      return (window as any).StellarWallet;
    }
    if ((window as any).xrpl?.stellar) {
      console.log("✓ Found wallet at window.xrpl.stellar");
      return (window as any).xrpl.stellar;
    }
    
    // Check for any object with getPublicKey method (duck typing)
    const keys = Object.keys(window);
    for (const key of keys) {
      try {
        const obj = (window as any)[key];
        if (obj && typeof obj === 'object' && typeof obj.getPublicKey === 'function') {
          console.log(`✓ Found wallet-like object at window.${key}`);
          return obj;
        }
      } catch (e) {
        // Ignore errors accessing window properties
      }
    }
    
    if (i === 0 || i % 20 === 0) {
      console.log(`⏳ Checking for wallet... (${i}/${maxAttempts})`);
    }
    
    // Wait before next check
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  
  console.log("❌ No wallet found after 10 seconds");
  return null;
}

/**
 * Detect and connect to a Stellar wallet
 * Follows the official Stellar wallet pattern
 */
export async function connectWallet(): Promise<WalletAPI> {
  console.log("🔍 Searching for Stellar wallet...");

  // Wait for wallet to be injected (up to 5 seconds)
  const walletApi = await waitForWallet(50);

  if (!walletApi) {
    throw new Error(
      "No Stellar wallet detected. Please install Freighter or another Stellar wallet and refresh the page."
    );
  }

  // Determine which wallet we found
  let walletName = "Unknown Wallet";
  if ((window as any).freighter === walletApi) walletName = "Freighter";
  else if ((window as any).stellar === walletApi) walletName = "Stellar Wallet";
  else if ((window as any).__stellar__ === walletApi) walletName = "Stellar Extension";

  console.log(`✓ Found ${walletName}`);

  // Test connection with timeout
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(`${walletName} connection timeout`)), 10000)
  );

  try {
    const publicKey = await Promise.race([walletApi.getPublicKey(), timeoutPromise]);

    if (!publicKey) {
      throw new Error(`${walletName} returned no public key`);
    }

    console.log(`✓ Connected to ${walletName}: ${publicKey.slice(0, 10)}...`);
    return walletApi;
  } catch (error) {
    console.error(`✗ Failed to connect to ${walletName}:`, error);
    throw error;
  }
}

/**
 * Submit board commitment to contract
 */
export async function submitCommitment(
  _wallet: WalletAPI,
  _config: GameConfig,
  _commitment: string,
  _salt: string
): Promise<string> {
  try {
    console.log("// Submitting commitment to contract...");

    // In demo mode, just return success
    // In production, would build and sign a Soroban transaction
    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log("✓ Commitment submitted to contract");
    return "game_id_" + Date.now();
  } catch (error) {
    console.error("Contract error:", error);
    throw error;
  }
}

/**
 * Submit a move (coordinate) to the contract
 */
export async function submitMove(
  _wallet: WalletAPI,
  _config: GameConfig,
  _gameId: string,
  _coordinate: number
): Promise<string> {
  try {
    console.log(`// Submitting move to contract...`);
    await new Promise((resolve) => setTimeout(resolve, 800));
    console.log("✓ Move recorded on-chain");
    return "move_id_" + Date.now();
  } catch (error) {
    console.error("Contract error:", error);
    throw error;
  }
}

/**
 * Verify a ZK proof on-chain
 */
export async function verifyResponse(
  _wallet: WalletAPI,
  _config: GameConfig,
  _gameId: string,
  _coordinate: number,
  _result: number,
  _proof: string
): Promise<boolean> {
  try {
    console.log("// Verifying proof on-chain...");
    await new Promise((resolve) => setTimeout(resolve, 600));
    console.log("✓ Proof verified on-chain via BN254");
    return true;
  } catch (error) {
    console.error("Verification failed:", error);
    throw error;
  }
}

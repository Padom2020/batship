import { useState, useCallback, useEffect } from "react";
import { connectWallet as connectWalletLib, WalletAPI, TESTNET_CONFIG } from "../lib/stellar";

export interface UseWalletState {
  wallet: WalletAPI | null;
  address: string | null;
  loading: boolean;
  error: string | null;
  isWalletAvailable: boolean;
}

export function useWallet() {
  const [state, setState] = useState<UseWalletState>({
    wallet: null,
    address: null,
    loading: false,
    error: null,
    isWalletAvailable: false,
  });

  // Check if wallet is available on mount
  useEffect(() => {
    const checkWallet = async () => {
      console.log("🔍 useWallet: Checking for wallet on mount...");
      
      // Poll for wallet availability - longer timeout
      for (let i = 0; i < 100; i++) {
        const hasFreighter = !!(window as any).freighter;
        const hasStellar = !!(window as any).stellar;
        const hasStellarExt = !!(window as any).__stellar__;
        const hasStellarWallet = !!(window as any).StellarWallet;
        const hasXrplStellar = !!(window as any).xrpl?.stellar;
        
        // Check for any object with getPublicKey
        let hasWalletLike = false;
        try {
          const keys = Object.keys(window);
          for (const key of keys) {
            const obj = (window as any)[key];
            if (obj && typeof obj === 'object' && typeof obj.getPublicKey === 'function') {
              hasWalletLike = true;
              break;
            }
          }
        } catch (e) {
          // Ignore
        }
        
        if (i === 0 || i % 20 === 0) {
          console.log(`useWallet: Check ${i}/100 - freighter: ${hasFreighter}, stellar: ${hasStellar}, __stellar__: ${hasStellarExt}, StellarWallet: ${hasStellarWallet}, xrpl.stellar: ${hasXrplStellar}, walletLike: ${hasWalletLike}`);
        }
        
        if (hasFreighter || hasStellar || hasStellarExt || hasStellarWallet || hasXrplStellar || hasWalletLike) {
          console.log("✓ useWallet: Wallet detected!");
          setState((prev) => ({ ...prev, isWalletAvailable: true }));
          return;
        }
        
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      
      // If we get here, no wallet was found
      console.log("❌ useWallet: No wallet detected after 10 seconds");
      console.log("Window keys with 'stellar':", Object.keys(window).filter(k => k.toLowerCase().includes('stellar')));
      setState((prev) => ({ ...prev, isWalletAvailable: false }));
    };

    checkWallet();
  }, []);

  const connect = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const wallet = await connectWalletLib();
      const address = await wallet.getPublicKey();
      setState({
        wallet,
        address,
        loading: false,
        error: null,
        isWalletAvailable: true,
      });
      return { wallet, address };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Failed to connect wallet";
      setState({
        wallet: null,
        address: null,
        loading: false,
        error: errorMsg,
        isWalletAvailable: false,
      });
      throw error;
    }
  }, []);

  const disconnect = useCallback(() => {
    setState({
      wallet: null,
      address: null,
      loading: false,
      error: null,
      isWalletAvailable: false,
    });
  }, []);

  return {
    ...state,
    connect,
    disconnect,
    config: TESTNET_CONFIG,
  };
}

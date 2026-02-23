import { useState, useCallback, useEffect } from "react";
import { WalletAPI, TESTNET_CONFIG } from "../lib/stellar";
import { setAllowed, isConnected, isAllowed, requestAccess, getAddress } from "@stellar/freighter-api";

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
    if(await isConnected() && await isAllowed()) {
        console.log("✅ Wallet is connected and allowed");
        const address = await getAddress();
        setState((prev) => ({ ...prev, isWalletAvailable: true, address: address.address, wallet: null }));
    };
  }

    checkWallet();

  }, [isConnected, isAllowed]);

  const connect = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      await setAllowed();
      const address = await getAddress();

      console.log(address);
      setState((prev) => ({ ...prev, isWalletAvailable: true, address: address.address, wallet: null }));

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

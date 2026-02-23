import { useState, useCallback, useEffect, useMemo } from "react";
import { isConnected, isAllowed, requestAccess, getAddress } from "@stellar/freighter-api";
import { IContractService, getContractService } from "../lib/soroban";
import { SorobanConfig, TESTNET_CONFIG } from "../lib/config";

export interface UseWalletState {
  address: string | null;
  loading: boolean;
  error: string | null;
  isWalletAvailable: boolean;
}

export interface UseWalletReturn extends UseWalletState {
  connect: () => Promise<void>;
  disconnect: () => void;
  contractService: IContractService;
  config: SorobanConfig;
}

/**
 * useWallet hook
 * Manages Freighter wallet connection state and provides ContractService instance
 * 
 * Validates: Requirements 4.2, 4.3
 */
export function useWallet(): UseWalletReturn {
  const [state, setState] = useState<UseWalletState>({
    address: null,
    loading: false,
    error: null,
    isWalletAvailable: false,
  });

  const contractService = useMemo(() => {
    return getContractService(TESTNET_CONFIG);
  }, []);

  // Check if Freighter is available on mount
  useEffect(() => {
    const checkWallet = async () => {
      try {
        console.log("🔍 Checking for Freighter wallet...");
        
        const connectedResult = await isConnected();
        const connected = (connectedResult as any).isConnected;
        
        if (!connected) {
          console.log("⚠️ Freighter not connected");
          setState((prev) => ({ 
            ...prev, 
            isWalletAvailable: false,
            error: "Freighter wallet not connected. Please install Freighter and refresh the page."
          }));
          return;
        }

        const allowedResult = await isAllowed();
        const allowed = (allowedResult as any).isAllowed;
        
        if (!allowed) {
          console.log("⚠️ Freighter access not allowed");
          setState((prev) => ({ 
            ...prev, 
            isWalletAvailable: true,
            error: "Freighter access not allowed. Please approve access in your wallet settings."
          }));
          return;
        }

        const addressObj = await getAddress();
        if (!addressObj || !addressObj.address) {
          throw new Error("Failed to retrieve address from Freighter");
        }

        console.log("✅ Freighter is connected and allowed");
        setState((prev) => ({ 
          ...prev, 
          isWalletAvailable: true, 
          address: addressObj.address,
          error: null
        }));
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Failed to check Freighter";
        console.error("❌ Freighter check failed:", errorMsg);
        setState((prev) => ({ 
          ...prev, 
          isWalletAvailable: false,
          error: errorMsg
        }));
      }
    };

    checkWallet();
  }, []);

  const connect = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      console.log("🔗 Connecting to Freighter...");
      
      const connectedResult = await isConnected();
      const connected = (connectedResult as any).isConnected;
      
      if (!connected) {
        throw new Error("Freighter is not available. Please install Freighter and refresh the page.");
      }

      await requestAccess();

      const addressObj = await getAddress();
      if (!addressObj || !addressObj.address) {
        throw new Error("Failed to retrieve address from Freighter");
      }

      console.log("✅ Freighter connected successfully");
      setState((prev) => ({ 
        ...prev, 
        isWalletAvailable: true, 
        address: addressObj.address,
        loading: false,
        error: null
      }));
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Failed to connect Freighter";
      console.error("❌ Freighter connection failed:", errorMsg);
      
      setState({
        address: null,
        loading: false,
        error: errorMsg,
        isWalletAvailable: false,
      });
      
      throw error;
    }
  }, []);

  const disconnect = useCallback(() => {
    console.log("🔌 Disconnecting Freighter...");
    setState({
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
    contractService,
    config: TESTNET_CONFIG,
  };
}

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
        console.log("🔍 [useWallet] Checking for Freighter wallet on mount...");
        
        const connectedResult = await isConnected();
        const connected = (connectedResult as any).isConnected;
        console.log(`🔍 [useWallet] isConnected() returned:`, { connected, fullResult: connectedResult });
        
        if (!connected) {
          console.log("⚠️ [useWallet] Freighter not connected");
          setState((prev) => ({ 
            ...prev, 
            isWalletAvailable: false,
            error: "Freighter wallet not connected. Please install Freighter and refresh the page."
          }));
          return;
        }

        const allowedResult = await isAllowed();
        const allowed = (allowedResult as any).isAllowed;
        console.log(`🔍 [useWallet] isAllowed() returned:`, { allowed, fullResult: allowedResult });
        
        if (!allowed) {
          console.log("⚠️ [useWallet] Freighter access not allowed");
          setState((prev) => ({ 
            ...prev, 
            isWalletAvailable: true,
            error: "Freighter access not allowed. Please approve access in your wallet settings."
          }));
          return;
        }

        const addressObj = await getAddress();
        console.log(`🔍 [useWallet] getAddress() returned:`, addressObj);
        
        if (!addressObj || !addressObj.address) {
          throw new Error("Failed to retrieve address from Freighter");
        }

        console.log(`✅ [useWallet] Freighter is connected and allowed. Address: ${addressObj.address}`);
        setState((prev) => {
          const newState = { 
            ...prev, 
            isWalletAvailable: true, 
            address: addressObj.address,
            error: null
          };
          console.log(`✅ [useWallet] Setting state:`, newState);
          return newState;
        });
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Failed to check Freighter";
        console.error("❌ [useWallet] Freighter check failed:", errorMsg, error);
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
    console.log("🔗 [useWallet] Connect button clicked");
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      console.log("🔗 [useWallet] Connecting to Freighter...");
      
      const connectedResult = await isConnected();
      const connected = (connectedResult as any).isConnected;
      console.log(`🔗 [useWallet] isConnected() returned:`, { connected });
      
      if (!connected) {
        throw new Error("Freighter is not available. Please install Freighter and refresh the page.");
      }

      console.log("🔗 [useWallet] Calling requestAccess()...");
      await requestAccess();
      console.log("🔗 [useWallet] requestAccess() completed");

      const addressObj = await getAddress();
      console.log(`🔗 [useWallet] getAddress() returned:`, addressObj);
      
      if (!addressObj || !addressObj.address) {
        throw new Error("Failed to retrieve address from Freighter");
      }

      console.log(`✅ [useWallet] Freighter connected successfully. Address: ${addressObj.address}`);
      setState((prev) => {
        const newState = { 
          ...prev, 
          isWalletAvailable: true, 
          address: addressObj.address,
          loading: false,
          error: null
        };
        console.log(`✅ [useWallet] Setting connected state:`, newState);
        return newState;
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Failed to connect Freighter";
      console.error("❌ [useWallet] Freighter connection failed:", errorMsg, error);
      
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

  const returnValue = {
    ...state,
    connect,
    disconnect,
    contractService,
    config: TESTNET_CONFIG,
  };
  
  console.log("🔄 [useWallet] Returning wallet state:", returnValue);
  
  return returnValue;
}

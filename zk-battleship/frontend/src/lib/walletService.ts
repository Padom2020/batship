/**
 * Wallet Service Layer
 * Provides abstraction for wallet operations using Freighter API
 * Handles wallet connection, address retrieval, and transaction signing
 */

import {
  isConnected,
  isAllowed,
  requestAccess,
  getAddress,
  signTransaction,
} from "@stellar/freighter-api";
import { ContractError, ContractErrorType, createContractError } from "./errors";

/**
 * WalletService interface for wallet operations
 */
export interface IWalletService {
  /**
   * Get the current wallet address
   * @throws ContractError if wallet is not connected
   */
  getAddress(): Promise<string>;

  /**
   * Sign a transaction with the wallet
   * @param transactionEnvelope - The transaction envelope to sign
   * @param networkPassphrase - The network passphrase for signing
   * @throws ContractError if signing fails
   */
  signTransaction(
    transactionEnvelope: string,
    networkPassphrase: string
  ): Promise<string>;

  /**
   * Check if wallet is connected and available
   */
  isConnected(): Promise<boolean>;

  /**
   * Request wallet access (prompts user to approve)
   * @throws ContractError if user denies access
   */
  requestAccess(): Promise<void>;
}

/**
 * WalletService implementation using Freighter API
 */
export class WalletService implements IWalletService {
  /**
   * Get the current wallet address
   * @throws ContractError if wallet is not connected
   */
  async getAddress(): Promise<string> {
    try {
      // Check if wallet is connected first
      const connectedResult = await isConnected();
      const connected = (connectedResult as any).isConnected;
      if (!connected) {
        throw new ContractError(
          ContractErrorType.WALLET_NOT_CONNECTED,
          "Wallet is not connected. Please connect your Freighter wallet."
        );
      }

      // Check if we have permission to access the address
      const allowedResult = await isAllowed();
      const allowed = (allowedResult as any).isAllowed;
      if (!allowed) {
        throw new ContractError(
          ContractErrorType.WALLET_NOT_CONNECTED,
          "Wallet access not allowed. Please approve access in your wallet settings."
        );
      }

      // Get the address from Freighter
      const addressObj = await getAddress();

      if (!addressObj || !addressObj.address) {
        throw new ContractError(
          ContractErrorType.WALLET_NOT_CONNECTED,
          "Failed to retrieve address from wallet"
        );
      }

      return addressObj.address;
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.WALLET_NOT_CONNECTED,
        error,
        "Failed to get wallet address"
      );
    }
  }

  /**
   * Sign a transaction with the wallet
   * @param transactionEnvelope - The transaction envelope to sign
   * @param networkPassphrase - The network passphrase for signing
   * @throws ContractError if signing fails
   */
  async signTransaction(
    transactionEnvelope: string,
    networkPassphrase: string
  ): Promise<string> {
    try {
      // Validate inputs
      if (!transactionEnvelope || typeof transactionEnvelope !== "string") {
        throw new ContractError(
          ContractErrorType.INVALID_PARAMETERS,
          "Invalid transaction envelope provided"
        );
      }

      if (!networkPassphrase || typeof networkPassphrase !== "string") {
        throw new ContractError(
          ContractErrorType.INVALID_PARAMETERS,
          "Invalid network passphrase provided"
        );
      }

      // Check if wallet is connected
      console.log('🔏 [WalletService] Checking wallet connection...');
      const connected = await isConnected();
      console.log('🔏 [WalletService] Connection result:', connected);
      
      if (!connected) {
        throw new ContractError(
          ContractErrorType.WALLET_NOT_CONNECTED,
          "Wallet is not connected. Please connect your Freighter wallet."
        );
      }

      // Sign the transaction
      console.log('🔏 [WalletService] Signing transaction...');
      console.log('🔏 [WalletService] Transaction envelope length:', transactionEnvelope.length);
      console.log('🔏 [WalletService] Network passphrase:', networkPassphrase);
      
      const signedTxResponse = await signTransaction(transactionEnvelope, {
        networkPassphrase,
      });

      // Log the raw response for debugging
      console.log('🔏 [WalletService] Raw signedTxResponse type:', typeof signedTxResponse);
      console.log('🔏 [WalletService] Raw signedTxResponse:', signedTxResponse);
      
      if (signedTxResponse && typeof signedTxResponse === 'object') {
        console.log('🔏 [WalletService] Response keys:', Object.keys(signedTxResponse));
        console.log('🔏 [WalletService] Response structure:', JSON.stringify(signedTxResponse, null, 2));
      }

      // Handle both string and object responses from Freighter
      let signedTx: string;
      if (typeof signedTxResponse === "string") {
        console.log('✅ [WalletService] Response is string, length:', (signedTxResponse as string).length);
        signedTx = signedTxResponse;
      } else if (
        signedTxResponse &&
        typeof signedTxResponse === "object" &&
        "signedTxXdr" in signedTxResponse
      ) {
        console.log('✅ [WalletService] Found signedTxXdr property');
        signedTx = (signedTxResponse as any).signedTxXdr;
      } else if (
        signedTxResponse &&
        typeof signedTxResponse === "object" &&
        "signedTransaction" in signedTxResponse
      ) {
        console.log('✅ [WalletService] Found signedTransaction property');
        signedTx = (signedTxResponse as any).signedTransaction;
      } else if (
        signedTxResponse &&
        typeof signedTxResponse === "object" &&
        "transaction" in signedTxResponse
      ) {
        console.log('✅ [WalletService] Found transaction property');
        signedTx = (signedTxResponse as any).transaction;
      } else {
        console.error('❌ [WalletService] Unknown response format');
        console.error('❌ [WalletService] Response type:', typeof signedTxResponse);
        console.error('❌ [WalletService] Response value:', signedTxResponse);
        throw new ContractError(
          ContractErrorType.SIGNING_FAILED,
          `Wallet returned invalid signed transaction format. Type: ${typeof signedTxResponse}, Value: ${JSON.stringify(signedTxResponse)}`
        );
      }

      if (!signedTx || typeof signedTx !== "string") {
        console.error('❌ [WalletService] signedTx validation failed');
        console.error('❌ [WalletService] signedTx type:', typeof signedTx);
        console.error('❌ [WalletService] signedTx value:', signedTx);
        throw new ContractError(
          ContractErrorType.SIGNING_FAILED,
          `Wallet returned invalid signed transaction. Type: ${typeof signedTx}`
        );
      }

      console.log('✅ [WalletService] Transaction signed successfully, length:', signedTx.length);
      return signedTx;
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Check if this is a user denial
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      if (
        errorMessage.includes("denied") ||
        errorMessage.includes("rejected") ||
        errorMessage.includes("cancelled")
      ) {
        throw new ContractError(
          ContractErrorType.WALLET_DENIED,
          "Transaction signing was denied by the user"
        );
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.SIGNING_FAILED,
        error,
        "Failed to sign transaction"
      );
    }
  }

  /**
   * Check if wallet is connected and available
   */
  async isConnected(): Promise<boolean> {
    try {
      const connectedResult = await isConnected();
      const connected = (connectedResult as any).isConnected;
      
      const allowedResult = await isAllowed();
      const allowed = (allowedResult as any).isAllowed;
      
      return connected && allowed;
    } catch (error) {
      // If there's any error checking connection, consider it not connected
      console.warn("Error checking wallet connection:", error);
      return false;
    }
  }

  /**
   * Request wallet access (prompts user to approve)
   * @throws ContractError if user denies access
   */
  async requestAccess(): Promise<void> {
    try {
      // Check if wallet is available first
      const connectedResult = await isConnected();
      const connected = (connectedResult as any).isConnected;
      if (!connected) {
        throw new ContractError(
          ContractErrorType.WALLET_NOT_CONNECTED,
          "Wallet is not available. Please install Freighter and refresh the page."
        );
      }

      // Request access from the wallet
      await requestAccess();
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Check if this is a user denial
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      if (
        errorMessage.includes("denied") ||
        errorMessage.includes("rejected") ||
        errorMessage.includes("cancelled")
      ) {
        throw new ContractError(
          ContractErrorType.WALLET_DENIED,
          "Wallet access was denied by the user"
        );
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.WALLET_NOT_CONNECTED,
        error,
        "Failed to request wallet access"
      );
    }
  }
}

/**
 * Singleton instance of WalletService
 */
let walletServiceInstance: WalletService | null = null;

/**
 * Get or create the WalletService singleton
 */
export function getWalletService(): IWalletService {
  if (!walletServiceInstance) {
    walletServiceInstance = new WalletService();
  }
  return walletServiceInstance;
}

/**
 * Reset the WalletService singleton (useful for testing)
 */
export function resetWalletService(): void {
  walletServiceInstance = null;
}

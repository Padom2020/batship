/**
 * Soroban Contract Service Layer
 * Orchestrates contract interactions by coordinating transaction building, signing, and submission
 * Provides high-level API for game creation, move submission, and proof verification
 */

import { Account } from "stellar-sdk";
import { ContractError, ContractErrorType, createContractError } from "./errors";
import { SorobanConfig, DEFAULT_CONFIG } from "./config";
import {
  GameCreatedResponse,
  MoveSubmittedResponse,
  ProofVerifiedResponse,
  TransactionResponse,
  PollingOptions,
  CreateGameParams,
  SubmitMoveParams,
  VerifyResponseParams,
} from "./types";
import { IWalletService, getWalletService } from "./walletService";
import { ITransactionBuilder, createTransactionBuilder } from "./transactionBuilder";
import { IRPCClient, createRPCClient } from "./rpcClient";

/**
 * ContractService interface for Soroban contract interactions
 */
export interface IContractService {
  /**
   * Create a game on-chain with both players' commitments
   * Orchestrates: transaction building → signing → submission → polling
   */
  createGame(
    player1: string,
    player2: string,
    commitment1: string,
    commitment2: string
  ): Promise<GameCreatedResponse>;

  /**
   * Submit a move to an existing game
   * Orchestrates: transaction building → signing → submission → polling
   */
  submitMove(
    gameId: string,
    attacker: string,
    coordinate: number
  ): Promise<MoveSubmittedResponse>;

  /**
   * Verify a response with a ZK proof
   * Orchestrates: transaction building → signing → submission → polling
   */
  verifyResponse(
    gameId: string,
    defender: string,
    coordinate: number,
    result: number,
    proof: string
  ): Promise<ProofVerifiedResponse>;

  /**
   * Poll transaction status until confirmed or timeout
   */
  pollTransactionStatus(
    txHash: string,
    options?: PollingOptions
  ): Promise<TransactionResponse>;
}

/**
 * ContractService implementation
 * Coordinates wallet, transaction building, and RPC communication
 */
export class ContractService implements IContractService {
  private config: SorobanConfig;
  private walletService: IWalletService;
  private transactionBuilder: ITransactionBuilder;
  private rpcClient: IRPCClient;

  constructor(
    config: SorobanConfig = DEFAULT_CONFIG,
    walletService?: IWalletService,
    transactionBuilder?: ITransactionBuilder,
    rpcClient?: IRPCClient
  ) {
    this.config = config;
    this.walletService = walletService || getWalletService();
    this.transactionBuilder = transactionBuilder || createTransactionBuilder(config);
    this.rpcClient = rpcClient || createRPCClient(config);
  }

  /**
   * Create a game on-chain with both players' commitments
   * Orchestrates: transaction building → signing → submission → polling
   *
   * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5
   */
  async createGame(
    player1: string,
    player2: string,
    commitment1: string,
    commitment2: string
  ): Promise<GameCreatedResponse> {
    try {
      // Validate wallet connection
      const isConnected = await this.walletService.isConnected();
      if (!isConnected) {
        throw new ContractError(
          ContractErrorType.WALLET_NOT_CONNECTED,
          "Wallet is not connected. Please connect your Freighter wallet."
        );
      }

      // Get player address from wallet
      const playerAddress = await this.walletService.getAddress();

      // Fetch source account for transaction building
      const sourceAccount = await this.transactionBuilder.fetchSourceAccount(playerAddress);

      // Build the create_game transaction
      const params: CreateGameParams = {
        player1,
        player2,
        commitment1,
        commitment2,
      };

      console.log('🔨 [ContractService] Building transaction...');
      const transactionEnvelope = await this.transactionBuilder.buildCreateGameTx(
        params,
        sourceAccount
      );
      console.log('✅ [ContractService] Transaction built');

      // Simulate the transaction to get resource requirements
      console.log('🔮 [ContractService] Simulating transaction...');
      const simulationResult = await this.rpcClient.simulateTransaction(transactionEnvelope);
      console.log('✅ [ContractService] Simulation complete');

      // Prepare the transaction with simulation results
      console.log('⚙️ [ContractService] Preparing transaction with simulation results...');
      const preparedTransaction = await this.transactionBuilder.prepareTransactionWithSimulation(
        transactionEnvelope,
        simulationResult
      );
      console.log('✅ [ContractService] Transaction prepared');

      // Sign the transaction with wallet
      console.log('📝 [ContractService] Signing transaction...');
      const signedTransaction = await this.walletService.signTransaction(
        preparedTransaction,
        this.config.networkPassphrase
      );
      console.log('✅ [ContractService] Transaction signed, length:', signedTransaction.length);

      // Submit the signed transaction to RPC
      console.log('📤 [ContractService] Submitting transaction to RPC...');
      const { txHash } = await this.rpcClient.submitTransaction(signedTransaction);
      console.log('✅ [ContractService] Transaction submitted, hash:', txHash);

      // Poll for transaction confirmation
      console.log('⏳ [ContractService] Polling for confirmation...');
      const status = await this.rpcClient.pollTransactionStatus(txHash);
      console.log('✅ [ContractService] Transaction confirmed, status:', status.status);

      // Check if transaction was confirmed
      if (status.status === "failed") {
        throw new ContractError(
          ContractErrorType.CONTRACT_ERROR,
          `Transaction failed: ${status.error || "Unknown error"}`,
          { txHash, status }
        );
      }

      // Extract game ID from transaction result
      // Note: This assumes the contract returns the game ID in the result
      const gameId = this.extractGameIdFromResult(status.result);

      return {
        gameId,
        txHash,
        player1,
        player2,
        timestamp: Date.now(),
      };
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.CONTRACT_ERROR,
        error,
        "Failed to create game"
      );
    }
  }

  /**
   * Submit a move to an existing game
   * Orchestrates: transaction building → signing → submission → polling
   *
   * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5
   */
  async submitMove(
    gameId: string,
    attacker: string,
    coordinate: number
  ): Promise<MoveSubmittedResponse> {
    try {
      // Validate wallet connection
      const isConnected = await this.walletService.isConnected();
      if (!isConnected) {
        throw new ContractError(
          ContractErrorType.WALLET_NOT_CONNECTED,
          "Wallet is not connected. Please connect your Freighter wallet."
        );
      }

      // Get player address from wallet
      const playerAddress = await this.walletService.getAddress();

      // Fetch source account for transaction building
      const sourceAccount = await this.transactionBuilder.fetchSourceAccount(playerAddress);

      // Build the submit_move transaction
      const params: SubmitMoveParams = {
        gameId,
        attacker,
        coordinate,
      };

      const transactionEnvelope = await this.transactionBuilder.buildSubmitMoveTx(
        params,
        sourceAccount
      );

      // Sign the transaction with wallet
      const signedTransaction = await this.walletService.signTransaction(
        transactionEnvelope,
        this.config.networkPassphrase
      );

      // Submit the signed transaction to RPC
      const { txHash } = await this.rpcClient.submitTransaction(signedTransaction);

      // Poll for transaction confirmation
      const status = await this.rpcClient.pollTransactionStatus(txHash);

      // Check if transaction was confirmed
      if (status.status === "failed") {
        throw new ContractError(
          ContractErrorType.CONTRACT_ERROR,
          `Transaction failed: ${status.error || "Unknown error"}`,
          { txHash, status }
        );
      }

      // Extract move ID from transaction result
      const moveId = this.extractMoveIdFromResult(status.result);

      return {
        moveId,
        txHash,
        coordinate,
        timestamp: Date.now(),
      };
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.CONTRACT_ERROR,
        error,
        "Failed to submit move"
      );
    }
  }

  /**
   * Verify a response with a ZK proof
   * Orchestrates: transaction building → signing → submission → polling
   *
   * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6
   */
  async verifyResponse(
    gameId: string,
    defender: string,
    coordinate: number,
    result: number,
    proof: string
  ): Promise<ProofVerifiedResponse> {
    try {
      // Validate wallet connection
      const isConnected = await this.walletService.isConnected();
      if (!isConnected) {
        throw new ContractError(
          ContractErrorType.WALLET_NOT_CONNECTED,
          "Wallet is not connected. Please connect your Freighter wallet."
        );
      }

      // Get player address from wallet
      const playerAddress = await this.walletService.getAddress();

      // Fetch source account for transaction building
      const sourceAccount = await this.transactionBuilder.fetchSourceAccount(playerAddress);

      // Build the verify_response transaction
      const params: VerifyResponseParams = {
        gameId,
        defender,
        coordinate,
        result,
        proof,
      };

      const transactionEnvelope = await this.transactionBuilder.buildVerifyResponseTx(
        params,
        sourceAccount
      );

      // Sign the transaction with wallet
      const signedTransaction = await this.walletService.signTransaction(
        transactionEnvelope,
        this.config.networkPassphrase
      );

      // Submit the signed transaction to RPC
      const { txHash } = await this.rpcClient.submitTransaction(signedTransaction);

      // Poll for transaction confirmation
      const status = await this.rpcClient.pollTransactionStatus(txHash);

      // Check if transaction was confirmed
      if (status.status === "failed") {
        throw new ContractError(
          ContractErrorType.PROOF_VERIFICATION_FAILED,
          `Proof verification failed: ${status.error || "Unknown error"}`,
          { txHash, status }
        );
      }

      // Extract verification result from transaction result
      const verified = this.extractVerificationResult(status.result);

      return {
        verified,
        txHash,
        coordinate,
        result,
        timestamp: Date.now(),
      };
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.PROOF_VERIFICATION_FAILED,
        error,
        "Failed to verify response"
      );
    }
  }

  /**
   * Poll transaction status until confirmed or timeout
   * Delegates to RPC client
   *
   * Validates: Requirements 5.2, 5.3
   */
  async pollTransactionStatus(
    txHash: string,
    options?: PollingOptions
  ): Promise<TransactionResponse> {
    try {
      return await this.rpcClient.pollTransactionStatus(txHash, options);
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.NETWORK_ERROR,
        error,
        "Failed to poll transaction status"
      );
    }
  }

  /**
   * Extract game ID from contract result
   * Placeholder implementation - will be updated based on actual contract response format
   */
  private extractGameIdFromResult(result: any): string {
    if (!result) {
      return `game_${Date.now()}`;
    }

    // Try common result formats
    if (typeof result === "string") {
      return result;
    }

    if (result.gameId) {
      return result.gameId;
    }

    if (result.id) {
      return result.id;
    }

    if (Array.isArray(result) && result.length > 0) {
      return String(result[0]);
    }

    return `game_${Date.now()}`;
  }

  /**
   * Extract move ID from contract result
   * Placeholder implementation - will be updated based on actual contract response format
   */
  private extractMoveIdFromResult(result: any): string {
    if (!result) {
      return `move_${Date.now()}`;
    }

    // Try common result formats
    if (typeof result === "string") {
      return result;
    }

    if (result.moveId) {
      return result.moveId;
    }

    if (result.id) {
      return result.id;
    }

    if (Array.isArray(result) && result.length > 0) {
      return String(result[0]);
    }

    return `move_${Date.now()}`;
  }

  /**
   * Extract verification result from contract result
   * Placeholder implementation - will be updated based on actual contract response format
   */
  private extractVerificationResult(result: any): boolean {
    if (!result) {
      return false;
    }

    // Try common result formats
    if (typeof result === "boolean") {
      return result;
    }

    if (result.verified !== undefined) {
      return Boolean(result.verified);
    }

    if (result.success !== undefined) {
      return Boolean(result.success);
    }

    if (typeof result === "number") {
      return result !== 0;
    }

    if (Array.isArray(result) && result.length > 0) {
      return Boolean(result[0]);
    }

    return false;
  }
}

/**
 * Singleton instance of ContractService
 */
let contractServiceInstance: IContractService | null = null;

/**
 * Get or create the ContractService singleton
 */
export function getContractService(
  config: SorobanConfig = DEFAULT_CONFIG
): IContractService {
  if (!contractServiceInstance) {
    contractServiceInstance = new ContractService(config);
  }
  return contractServiceInstance;
}

/**
 * Create a new ContractService instance (for testing or multiple instances)
 */
export function createContractService(
  config: SorobanConfig = DEFAULT_CONFIG,
  walletService?: IWalletService,
  transactionBuilder?: ITransactionBuilder,
  rpcClient?: IRPCClient
): IContractService {
  return new ContractService(config, walletService, transactionBuilder, rpcClient);
}

/**
 * Reset the ContractService singleton (useful for testing)
 */
export function resetContractService(): void {
  contractServiceInstance = null;
}

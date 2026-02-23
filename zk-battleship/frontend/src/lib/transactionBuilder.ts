/**
 * Transaction Builder for Soroban Contract Interactions
 * Constructs and manages Soroban transaction envelopes for contract calls
 */

import {
  Account,
  TransactionBuilder as StellarTransactionBuilder,
  StrKey,
  Contract,
  nativeToScVal,
  Address,
  Horizon,
} from "stellar-sdk";
import { ContractError, ContractErrorType, createContractError } from "./errors";
import { SorobanConfig } from "./config";
import {
  CreateGameParams,
  SubmitMoveParams,
  VerifyResponseParams,
} from "./types";

/**
 * TransactionBuilder interface for building Soroban transactions
 */
export interface ITransactionBuilder {
  /**
   * Build a create_game transaction
   */
  buildCreateGameTx(
    params: CreateGameParams,
    sourceAccount: Account
  ): Promise<string>;

  /**
   * Build a submit_move transaction
   */
  buildSubmitMoveTx(
    params: SubmitMoveParams,
    sourceAccount: Account
  ): Promise<string>;

  /**
   * Build a verify_response transaction
   */
  buildVerifyResponseTx(
    params: VerifyResponseParams,
    sourceAccount: Account
  ): Promise<string>;

  /**
   * Fetch source account from Horizon
   */
  fetchSourceAccount(address: string): Promise<Account>;
}

/**
 * TransactionBuilder implementation for Soroban contracts
 */
export class TransactionBuilder implements ITransactionBuilder {
  private config: SorobanConfig;
  private horizonClient: any;

  constructor(config: SorobanConfig) {
    this.config = config;
    // Initialize Horizon client for account fetching
    this.initializeHorizonClient();
  }

  /**
   * Initialize Horizon client for account data fetching
   */
  private initializeHorizonClient(): void {
    try {
      this.horizonClient = new Horizon.Server(this.config.horizonUrl);
    } catch (error) {
      console.warn("Failed to initialize Horizon client:", error);
    }
  }

  /**
   * Fetch source account from Horizon
   * @throws ContractError if account not found or network error
   */
  async fetchSourceAccount(address: string): Promise<Account> {
    try {
      // Validate address format
      if (!StrKey.isValidEd25519PublicKey(address)) {
        throw new ContractError(
          ContractErrorType.INVALID_PARAMETERS,
          `Invalid Stellar address: ${address}`
        );
      }

      // Fetch account from Horizon
      if (!this.horizonClient) {
        throw new Error("Horizon client not initialized");
      }

      const accountData = await this.horizonClient.loadAccount(address);

      // Create Account object from Horizon response
      const account = new Account(address, accountData.sequence);

      return account;
    } catch (error) {
      // Check if it's a 404 (account not found)
      if (
        error instanceof Error &&
        error.message.includes("404") &&
        error.message.includes("not found")
      ) {
        throw new ContractError(
          ContractErrorType.ACCOUNT_NOT_FOUND,
          `Account not found on ${this.config.network}: ${address}. Please ensure the account is funded.`,
          { address }
        );
      }

      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.NETWORK_ERROR,
        error,
        `Failed to fetch account ${address} from Horizon`
      );
    }
  }

  /**
   * Build a create_game transaction
   * Calls the create_game contract function with both players' addresses and commitments
   */
  async buildCreateGameTx(
    params: CreateGameParams,
    sourceAccount: Account
  ): Promise<string> {
    try {
      // Validate parameters
      this.validateCreateGameParams(params);

      // Get network passphrase
      const networkPassphrase = this.config.networkPassphrase;

      // Create transaction builder
      const txBuilder = new StellarTransactionBuilder(sourceAccount, {
        fee: "100", // Base fee in stroops
        networkPassphrase,
        timebounds: {
          minTime: 0,
          maxTime: Math.floor(Date.now() / 1000) + 300, // 5 minutes from now
        },
      });

      // Build the contract invocation
      const contract = new Contract(this.config.contractId);

      // Create the operation for create_game
      const operation = contract.call(
        "create_game",
        new Address(params.player1).toScVal(),
        new Address(params.player2).toScVal(),
        nativeToScVal(params.commitment1, { type: "string" }),
        nativeToScVal(params.commitment2, { type: "string" })
      );

      // Add operation to transaction
      txBuilder.addOperation(operation);

      // Build and return the transaction envelope
      const transaction = txBuilder.build();
      const envelope = transaction.toEnvelope().toXDR("base64");

      return envelope;
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.TRANSACTION_BUILD_FAILED,
        error,
        "Failed to build create_game transaction"
      );
    }
  }

  /**
   * Build a submit_move transaction
   * Calls the submit_move contract function with game ID and target coordinate
   */
  async buildSubmitMoveTx(
    params: SubmitMoveParams,
    sourceAccount: Account
  ): Promise<string> {
    try {
      // Validate parameters
      this.validateSubmitMoveParams(params);

      // Get network passphrase
      const networkPassphrase = this.config.networkPassphrase;

      // Create transaction builder
      const txBuilder = new StellarTransactionBuilder(sourceAccount, {
        fee: "100", // Base fee in stroops
        networkPassphrase,
        timebounds: {
          minTime: 0,
          maxTime: Math.floor(Date.now() / 1000) + 300, // 5 minutes from now
        },
      });

      // Build the contract invocation
      const contract = new Contract(this.config.contractId);

      // Create the operation for submit_move
      const operation = contract.call(
        "submit_move",
        nativeToScVal(params.gameId, { type: "string" }),
        new Address(params.attacker).toScVal(),
        nativeToScVal(params.coordinate, { type: "u32" })
      );

      // Add operation to transaction
      txBuilder.addOperation(operation);

      // Build and return the transaction envelope
      const transaction = txBuilder.build();
      const envelope = transaction.toEnvelope().toXDR("base64");

      return envelope;
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.TRANSACTION_BUILD_FAILED,
        error,
        "Failed to build submit_move transaction"
      );
    }
  }

  /**
   * Build a verify_response transaction
   * Calls the verify_response contract function with proof and result
   */
  async buildVerifyResponseTx(
    params: VerifyResponseParams,
    sourceAccount: Account
  ): Promise<string> {
    try {
      // Validate parameters
      this.validateVerifyResponseParams(params);

      // Get network passphrase
      const networkPassphrase = this.config.networkPassphrase;

      // Create transaction builder
      const txBuilder = new StellarTransactionBuilder(sourceAccount, {
        fee: "100", // Base fee in stroops
        networkPassphrase,
        timebounds: {
          minTime: 0,
          maxTime: Math.floor(Date.now() / 1000) + 300, // 5 minutes from now
        },
      });

      // Build the contract invocation
      const contract = new Contract(this.config.contractId);

      // Create the operation for verify_response
      const operation = contract.call(
        "verify_response",
        nativeToScVal(params.gameId, { type: "string" }),
        new Address(params.defender).toScVal(),
        nativeToScVal(params.coordinate, { type: "u32" }),
        nativeToScVal(params.result, { type: "u32" }),
        nativeToScVal(params.proof, { type: "string" })
      );

      // Add operation to transaction
      txBuilder.addOperation(operation);

      // Build and return the transaction envelope
      const transaction = txBuilder.build();
      const envelope = transaction.toEnvelope().toXDR("base64");

      return envelope;
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.TRANSACTION_BUILD_FAILED,
        error,
        "Failed to build verify_response transaction"
      );
    }
  }

  /**
   * Validate create_game parameters
   */
  private validateCreateGameParams(params: CreateGameParams): void {
    if (!params.player1 || !StrKey.isValidEd25519PublicKey(params.player1)) {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid player1 address"
      );
    }

    if (!params.player2 || !StrKey.isValidEd25519PublicKey(params.player2)) {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid player2 address"
      );
    }

    if (!params.commitment1 || typeof params.commitment1 !== "string") {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid commitment1"
      );
    }

    if (!params.commitment2 || typeof params.commitment2 !== "string") {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid commitment2"
      );
    }
  }

  /**
   * Validate submit_move parameters
   */
  private validateSubmitMoveParams(params: SubmitMoveParams): void {
    if (!params.gameId || typeof params.gameId !== "string") {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid gameId"
      );
    }

    if (!params.attacker || !StrKey.isValidEd25519PublicKey(params.attacker)) {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid attacker address"
      );
    }

    if (
      typeof params.coordinate !== "number" ||
      params.coordinate < 0 ||
      params.coordinate > 99
    ) {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid coordinate (must be 0-99)"
      );
    }
  }

  /**
   * Validate verify_response parameters
   */
  private validateVerifyResponseParams(params: VerifyResponseParams): void {
    if (!params.gameId || typeof params.gameId !== "string") {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid gameId"
      );
    }

    if (!params.defender || !StrKey.isValidEd25519PublicKey(params.defender)) {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid defender address"
      );
    }

    if (
      typeof params.coordinate !== "number" ||
      params.coordinate < 0 ||
      params.coordinate > 99
    ) {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid coordinate (must be 0-99)"
      );
    }

    if (typeof params.result !== "number" || (params.result !== 0 && params.result !== 1)) {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid result (must be 0 or 1)"
      );
    }

    if (!params.proof || typeof params.proof !== "string") {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid proof"
      );
    }
  }
}

/**
 * Create a TransactionBuilder instance
 */
export function createTransactionBuilder(
  config: SorobanConfig
): ITransactionBuilder {
  return new TransactionBuilder(config);
}

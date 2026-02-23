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
   * Prepare a transaction with simulation results
   */
  prepareTransactionWithSimulation(
    transactionEnvelope: string,
    simulationResult: any
  ): Promise<string>;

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
   * Prepare a transaction with simulation results
   * Adds resource footprint and updates fees based on simulation
   */
  async prepareTransactionWithSimulation(
    transactionEnvelope: string,
    simulationResult: any
  ): Promise<string> {
    try {
      console.log('⚙️ [TransactionBuilder] Preparing transaction with simulation...');
      console.log('📊 [TransactionBuilder] Simulation result:', simulationResult);
      
      // Import necessary stellar-sdk functions
      const StellarSDK = await import('stellar-sdk');
      
      // Parse the transaction
      const parsedTx = StellarSDK.TransactionBuilder.fromXDR(
        transactionEnvelope, 
        this.config.networkPassphrase
      );
      
      // Ensure it's a regular transaction, not a fee bump
      if (!(parsedTx instanceof StellarSDK.Transaction)) {
        throw new Error('Expected a regular transaction, got fee bump transaction');
      }
      
      const transaction = parsedTx;
      
      // Check if simulation was successful
      if (!simulationResult) {
        throw new Error('No simulation result provided');
      }
      
      if (simulationResult.error) {
        throw new Error(`Simulation failed: ${simulationResult.error}`);
      }

      // Build Soroban data from simulation result
      let sorobanData = undefined;
      if (simulationResult.transactionData) {
        sorobanData = new StellarSDK.SorobanDataBuilder(simulationResult.transactionData).build();
      }

      // Calculate minimum resource fee
      const minResourceFee = simulationResult.minResourceFee || '0';
      
      // Get the auth from simulation if available
      const auth = simulationResult.results?.[0]?.auth || [];
      console.log('🔐 [TransactionBuilder] Auth from simulation:', auth);
      
      // Clone and update the transaction
      const txBuilder = StellarSDK.TransactionBuilder.cloneFrom(transaction, {
        fee: (BigInt(transaction.fee) + BigInt(minResourceFee)).toString(),
        sorobanData,
        networkPassphrase: this.config.networkPassphrase,
      });

      // Build the updated transaction
      const preparedTx = txBuilder.build();
      
      console.log('✅ [TransactionBuilder] Transaction prepared with simulation data');
      
      return preparedTx.toEnvelope().toXDR('base64');
    } catch (error) {
      console.error('❌ [TransactionBuilder] Failed to prepare transaction:', error);
      throw createContractError(
        ContractErrorType.TRANSACTION_BUILD_FAILED,
        error,
        "Failed to prepare transaction with simulation results"
      );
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

      // Convert hex string commitments to Bytes
      // Remove '0x' prefix if present and convert to Buffer
      const commitment1Hex = params.commitment1.replace(/^0x/, '');
      const commitment2Hex = params.commitment2.replace(/^0x/, '');
      
      const commitment1Bytes = Buffer.from(commitment1Hex, 'hex');
      const commitment2Bytes = Buffer.from(commitment2Hex, 'hex');

      // Create the operation for create_game
      const operation = contract.call(
        "create_game",
        new Address(params.player1).toScVal(),
        new Address(params.player2).toScVal(),
        nativeToScVal(commitment1Bytes, { type: "bytes" }),
        nativeToScVal(commitment2Bytes, { type: "bytes" })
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

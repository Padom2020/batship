/**
 * RPC Communication Layer for Soroban Contract Interactions
 * Handles transaction submission, status polling, and account data fetching
 * Implements retry logic with exponential backoff and timeout handling
 */

import { ContractError, ContractErrorType, createContractError } from "./errors";
import { SorobanConfig } from "./config";
import { TransactionResponse, PollingOptions, DEFAULT_POLLING_OPTIONS, AccountInfo } from "./types";

/**
 * RPC Client interface for Soroban network communication
 */
export interface IRPCClient {
  /**
   * Simulate a transaction to get resource requirements
   * @param transaction - The unsigned transaction envelope (base64)
   * @throws ContractError if simulation fails
   */
  simulateTransaction(transaction: string): Promise<any>;

  /**
   * Submit a signed transaction to the RPC endpoint
   * @param signedTransaction - The signed transaction envelope (base64)
   * @throws ContractError if submission fails
   */
  submitTransaction(signedTransaction: string): Promise<{ txHash: string }>;

  /**
   * Get transaction status from the RPC endpoint
   * @param txHash - The transaction hash to check
   * @throws ContractError if status check fails
   */
  getTransactionStatus(txHash: string): Promise<TransactionResponse>;

  /**
   * Get account information from the RPC endpoint
   * @param address - The account address
   * @throws ContractError if account fetch fails
   */
  getAccount(address: string): Promise<AccountInfo>;

  /**
   * Poll transaction status until confirmed or timeout
   * @param txHash - The transaction hash to poll
   * @param options - Polling options (maxAttempts, delayMs, timeoutMs)
   * @throws ContractError if polling times out or fails
   */
  pollTransactionStatus(
    txHash: string,
    options?: PollingOptions
  ): Promise<TransactionResponse>;
}

/**
 * Retry configuration for exponential backoff
 */
interface RetryConfig {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
};

/**
 * RPC Client implementation for Soroban network communication
 */
export class RPCClient implements IRPCClient {
  private config: SorobanConfig;
  private retryConfig: RetryConfig;

  constructor(config: SorobanConfig, retryConfig?: Partial<RetryConfig>) {
    this.config = config;
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  /**
   * Simulate a transaction to get resource requirements
   * Required for Soroban transactions before submission
   * @param transaction - The unsigned transaction envelope (base64)
   * @throws ContractError if simulation fails
   */
  async simulateTransaction(transaction: string): Promise<any> {
    try {
      console.log(`🔮 [RPCClient] Simulating transaction...`);
      
      const response = await this.makeRPCCall("simulateTransaction", {
        transaction,
      });

      console.log(`📡 [RPCClient] Simulation response:`, response);

      if (response.error) {
        console.error(`❌ [RPCClient] Simulation error:`, response.error);
        throw new Error(
          `Simulation error: ${response.error.message || JSON.stringify(response.error)}`
        );
      }

      if (!response.result) {
        throw new Error("No result in simulation response");
      }

      console.log(`✅ [RPCClient] Simulation successful`);
      return response.result;
    } catch (error) {
      throw createContractError(
        ContractErrorType.TRANSACTION_BUILD_FAILED,
        error,
        "Failed to simulate transaction"
      );
    }
  }

  /**
   * Submit a signed transaction to the RPC endpoint
   * Implements retry logic with exponential backoff
   * @param signedTransaction - The signed transaction envelope (base64)
   * @throws ContractError if submission fails after retries
   */
  async submitTransaction(signedTransaction: string): Promise<{ txHash: string }> {
    // Validate input
    if (!signedTransaction || typeof signedTransaction !== "string") {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid signed transaction provided"
      );
    }

    let lastError: Error | null = null;

    // Retry loop with exponential backoff
    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        // Calculate delay for this attempt (exponential backoff)
        if (attempt > 0) {
          const delayMs = Math.min(
            this.retryConfig.initialDelayMs *
              Math.pow(this.retryConfig.backoffMultiplier, attempt - 1),
            this.retryConfig.maxDelayMs
          );
          await this.delay(delayMs);
        }

        // Make the RPC call
        console.log(`📤 [RPCClient] Submitting transaction to RPC...`);
        const response = await this.makeRPCCall("sendTransaction", {
          transaction: signedTransaction,
        });

        console.log(`📡 [RPCClient] Submit response:`, response);

        // Check for errors in response
        if (response.error) {
          console.error(`❌ [RPCClient] Submit error:`, response.error);
          throw new Error(
            `RPC error: ${response.error.message || JSON.stringify(response.error)}`
          );
        }

        // Check if transaction failed immediately
        if (response.result?.status === "ERROR") {
          console.error(`❌ [RPCClient] Transaction failed with error:`, response.result.errorResultXdr);
          throw new Error(
            `Transaction failed: ${response.result.errorResultXdr || 'Unknown error'}`
          );
        }

        // Extract transaction hash from response
        const txHash = response.result?.hash || response.result?.id;
        console.log(`📋 [RPCClient] Extracted txHash:`, txHash);
        
        if (!txHash) {
          console.error(`❌ [RPCClient] No hash in response, full result:`, response.result);
          throw new Error("No transaction hash in RPC response");
        }

        console.log(`✅ [RPCClient] Transaction submitted with hash: ${txHash}`);
        return { txHash };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Check if error is retryable
        const isRetryable = this.isRetryableError(lastError);

        // If not retryable or last attempt, throw error
        if (!isRetryable || attempt === this.retryConfig.maxRetries) {
          throw createContractError(
            ContractErrorType.SUBMISSION_FAILED,
            lastError,
            "Failed to submit transaction to RPC endpoint"
          );
        }

        // Log retry attempt
        console.warn(
          `Transaction submission attempt ${attempt + 1} failed, retrying...`,
          lastError.message
        );
      }
    }

    // Should not reach here, but just in case
    throw createContractError(
      ContractErrorType.SUBMISSION_FAILED,
      lastError || new Error("Unknown error"),
      "Failed to submit transaction after all retries"
    );
  }

  /**
   * Get transaction status from the RPC endpoint
   * @param txHash - The transaction hash to check
   * @throws ContractError if status check fails
   */
  async getTransactionStatus(txHash: string): Promise<TransactionResponse> {
    try {
      // Validate input
      if (!txHash || typeof txHash !== "string") {
        throw new ContractError(
          ContractErrorType.INVALID_PARAMETERS,
          "Invalid transaction hash provided"
        );
      }

      // Make the RPC call
      const response = await this.makeRPCCall("getTransaction", {
        hash: txHash,
      });

      console.log(`📡 [RPCClient] RPC response for ${txHash.slice(0, 16)}:`, response);

      // Check for errors in response
      if (response.error) {
        console.log(`⚠️ [RPCClient] RPC error:`, response.error);
        // 404 means transaction not found yet (still pending)
        if (response.error.code === -32603 || response.error.message?.includes("not found")) {
          console.log(`⏳ [RPCClient] Transaction not found yet, still pending`);
          return {
            txHash,
            status: "pending",
            timestamp: Date.now(),
          };
        }

        throw new Error(
          `RPC error: ${response.error.message || JSON.stringify(response.error)}`
        );
      }

      // Parse transaction status from response
      const result = response.result;
      if (!result) {
        console.log(`⏳ [RPCClient] No result yet, still pending`);
        return {
          txHash,
          status: "pending",
          timestamp: Date.now(),
        };
      }

      console.log(`📊 [RPCClient] Transaction result:`, result);

      // Determine status based on response
      let status: "pending" | "confirmed" | "failed" = "pending";
      if (result.status === "SUCCESS" || result.status === "CONFIRMED") {
        status = "confirmed";
        console.log(`✅ [RPCClient] Transaction confirmed`);
      } else if (result.status === "FAILED" || result.status === "ERROR") {
        status = "failed";
        console.log(`❌ [RPCClient] Transaction failed`);
      } else {
        console.log(`⏳ [RPCClient] Transaction status: ${result.status}`);
      }

      return {
        txHash,
        status,
        result: result.result,
        error: result.error,
        timestamp: Date.now(),
      };
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.NETWORK_ERROR,
        error,
        `Failed to get transaction status for ${txHash}`
      );
    }
  }

  /**
   * Get account information from the RPC endpoint
   * @param address - The account address
   * @throws ContractError if account fetch fails
   */
  async getAccount(address: string): Promise<AccountInfo> {
    try {
      // Validate input
      if (!address || typeof address !== "string") {
        throw new ContractError(
          ContractErrorType.INVALID_PARAMETERS,
          "Invalid address provided"
        );
      }

      // Make the RPC call
      const response = await this.makeRPCCall("getAccount", {
        accountId: address,
      });

      // Check for errors in response
      if (response.error) {
        // 404 means account not found
        if (response.error.code === -32603 || response.error.message?.includes("not found")) {
          throw new ContractError(
            ContractErrorType.ACCOUNT_NOT_FOUND,
            `Account not found: ${address}`
          );
        }

        throw new Error(
          `RPC error: ${response.error.message || JSON.stringify(response.error)}`
        );
      }

      // Parse account information from response
      const result = response.result;
      if (!result) {
        throw new Error("No account data in RPC response");
      }

      return {
        id: result.id || address,
        sequence: result.sequence || "0",
        balances: result.balances || [],
      };
    } catch (error) {
      // If it's already a ContractError, re-throw it
      if (error instanceof ContractError) {
        throw error;
      }

      // Otherwise, wrap it in a ContractError
      throw createContractError(
        ContractErrorType.NETWORK_ERROR,
        error,
        `Failed to get account information for ${address}`
      );
    }
  }

  /**
   * Poll transaction status until confirmed or timeout
   * Implements configurable polling with timeout handling
   * @param txHash - The transaction hash to poll
   * @param options - Polling options (maxAttempts, delayMs, timeoutMs)
   * @throws ContractError if polling times out or fails
   */
  async pollTransactionStatus(
    txHash: string,
    options?: PollingOptions
  ): Promise<TransactionResponse> {
    // Merge options with defaults
    const pollingOptions = { ...DEFAULT_POLLING_OPTIONS, ...options };
    const { maxAttempts = 60, delayMs = 1000, timeoutMs = 60000 } = pollingOptions;

    // Validate input
    if (!txHash || typeof txHash !== "string") {
      throw new ContractError(
        ContractErrorType.INVALID_PARAMETERS,
        "Invalid transaction hash provided"
      );
    }

    const startTime = Date.now();
    let lastStatus: TransactionResponse | null = null;

    // Poll loop
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        // Check timeout
        const elapsedMs = Date.now() - startTime;
        if (elapsedMs > timeoutMs) {
          console.error(`❌ [RPCClient] Polling timeout after ${elapsedMs}ms, ${attempt} attempts`);
          throw new ContractError(
            ContractErrorType.CONFIRMATION_TIMEOUT,
            `Transaction confirmation timed out after ${elapsedMs}ms`,
            { txHash, attempts: attempt, elapsedMs }
          );
        }

        // Get transaction status
        console.log(`🔍 [RPCClient] Polling attempt ${attempt + 1}/${maxAttempts} for tx ${txHash.slice(0, 16)}...`);
        lastStatus = await this.getTransactionStatus(txHash);
        console.log(`📊 [RPCClient] Status: ${lastStatus.status}`);

        // If confirmed or failed, return immediately
        if (lastStatus.status === "confirmed" || lastStatus.status === "failed") {
          console.log(`✅ [RPCClient] Transaction ${lastStatus.status} after ${attempt + 1} attempts`);
          return lastStatus;
        }

        // If not the last attempt, wait before polling again
        if (attempt < maxAttempts - 1) {
          await this.delay(delayMs);
        }
      } catch (error) {
        // If it's a timeout error, re-throw it
        if (error instanceof ContractError && error.type === ContractErrorType.CONFIRMATION_TIMEOUT) {
          throw error;
        }

        // For other errors, log and continue polling
        console.warn(`Error polling transaction status (attempt ${attempt + 1}):`, error);

        // If not the last attempt, wait before retrying
        if (attempt < maxAttempts - 1) {
          await this.delay(delayMs);
        }
      }
    }

    // If we've exhausted all attempts, throw timeout error
    throw new ContractError(
      ContractErrorType.CONFIRMATION_TIMEOUT,
      `Transaction confirmation timed out after ${maxAttempts} attempts`,
      { txHash, attempts: maxAttempts, lastStatus }
    );
  }

  /**
   * Make an RPC call to the Soroban RPC endpoint
   * @param method - The RPC method name
   * @param params - The RPC method parameters
   * @throws Error if the RPC call fails
   */
  private async makeRPCCall(method: string, params: any): Promise<any> {
    try {
      const response = await fetch(this.config.rpcUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: this.generateRequestId(),
          method,
          params,
        }),
      });

      // Check HTTP status
      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status}: ${response.statusText}`
        );
      }

      // Parse JSON response
      const data = await response.json();

      return data;
    } catch (error) {
      // Re-throw with context
      throw new Error(
        `RPC call failed for method '${method}': ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  /**
   * Check if an error is retryable
   * Network errors and timeouts are retryable, but invalid parameters are not
   */
  private isRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase();

    // Network errors are retryable
    if (
      message.includes("network") ||
      message.includes("timeout") ||
      message.includes("econnrefused") ||
      message.includes("enotfound") ||
      message.includes("fetch")
    ) {
      return true;
    }

    // HTTP 5xx errors are retryable
    if (message.includes("http 5")) {
      return true;
    }

    // HTTP 429 (rate limit) is retryable
    if (message.includes("http 429")) {
      return true;
    }

    // Default to not retryable
    return false;
  }

  /**
   * Delay execution for a specified number of milliseconds
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Generate a unique request ID for JSON-RPC calls
   */
  private generateRequestId(): number {
    return Math.floor(Math.random() * 1000000);
  }
}

/**
 * Create an RPC Client instance
 */
export function createRPCClient(
  config: SorobanConfig,
  retryConfig?: Partial<RetryConfig>
): IRPCClient {
  return new RPCClient(config, retryConfig);
}

/**
 * Singleton instance of RPCClient
 */
let rpcClientInstance: IRPCClient | null = null;

/**
 * Get or create the RPCClient singleton
 */
export function getRPCClient(config: SorobanConfig): IRPCClient {
  if (!rpcClientInstance) {
    rpcClientInstance = createRPCClient(config);
  }
  return rpcClientInstance;
}

/**
 * Reset the RPCClient singleton (useful for testing)
 */
export function resetRPCClient(): void {
  rpcClientInstance = null;
}

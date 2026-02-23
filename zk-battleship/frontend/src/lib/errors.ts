/**
 * Error handling for Soroban contract interactions
 */

export enum ContractErrorType {
  WALLET_NOT_CONNECTED = 'WALLET_NOT_CONNECTED',
  WALLET_DENIED = 'WALLET_DENIED',
  TRANSACTION_BUILD_FAILED = 'TRANSACTION_BUILD_FAILED',
  SIGNING_FAILED = 'SIGNING_FAILED',
  SUBMISSION_FAILED = 'SUBMISSION_FAILED',
  CONFIRMATION_TIMEOUT = 'CONFIRMATION_TIMEOUT',
  CONTRACT_ERROR = 'CONTRACT_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  INVALID_PARAMETERS = 'INVALID_PARAMETERS',
  ACCOUNT_NOT_FOUND = 'ACCOUNT_NOT_FOUND',
  INSUFFICIENT_BALANCE = 'INSUFFICIENT_BALANCE',
  PROOF_VERIFICATION_FAILED = 'PROOF_VERIFICATION_FAILED',
}

/**
 * Custom error class for contract-related errors
 */
export class ContractError extends Error {
  type: ContractErrorType;
  details?: any;
  originalError?: Error;

  constructor(
    type: ContractErrorType,
    message: string,
    details?: any,
    originalError?: Error
  ) {
    super(message);
    this.name = 'ContractError';
    this.type = type;
    this.details = details;
    this.originalError = originalError;

    // Maintain proper prototype chain for instanceof checks
    Object.setPrototypeOf(this, ContractError.prototype);
  }

  /**
   * Get a user-friendly error message
   */
  getUserMessage(): string {
    switch (this.type) {
      case ContractErrorType.WALLET_NOT_CONNECTED:
        return 'Wallet not connected. Please connect your Freighter wallet and try again.';
      case ContractErrorType.WALLET_DENIED:
        return 'Transaction signing was denied. Please approve the transaction in your wallet.';
      case ContractErrorType.TRANSACTION_BUILD_FAILED:
        return 'Failed to build transaction. Please check your parameters and try again.';
      case ContractErrorType.SIGNING_FAILED:
        return 'Failed to sign transaction. Please check your wallet and try again.';
      case ContractErrorType.SUBMISSION_FAILED:
        return 'Failed to submit transaction to the network. Please try again.';
      case ContractErrorType.CONFIRMATION_TIMEOUT:
        return 'Transaction confirmation timed out. Please check the transaction status manually.';
      case ContractErrorType.CONTRACT_ERROR:
        return `Contract error: ${this.details?.message || 'Unknown error'}`;
      case ContractErrorType.NETWORK_ERROR:
        return 'Network error. Please check your connection and try again.';
      case ContractErrorType.INVALID_PARAMETERS:
        return `Invalid parameters: ${this.details?.message || 'Unknown error'}`;
      case ContractErrorType.ACCOUNT_NOT_FOUND:
        return 'Account not found on the network. Please ensure your account is funded.';
      case ContractErrorType.INSUFFICIENT_BALANCE:
        return 'Insufficient balance to pay transaction fees. Please fund your account.';
      case ContractErrorType.PROOF_VERIFICATION_FAILED:
        return 'Proof verification failed. The proof may be invalid or expired.';
      default:
        return this.message;
    }
  }

  /**
   * Check if error is retryable
   */
  isRetryable(): boolean {
    return [
      ContractErrorType.NETWORK_ERROR,
      ContractErrorType.SUBMISSION_FAILED,
      ContractErrorType.CONFIRMATION_TIMEOUT,
    ].includes(this.type);
  }

  /**
   * Convert to JSON for logging
   */
  toJSON() {
    return {
      name: this.name,
      type: this.type,
      message: this.message,
      userMessage: this.getUserMessage(),
      details: this.details,
      stack: this.stack,
    };
  }
}

/**
 * Helper function to create a ContractError from an unknown error
 */
export function createContractError(
  type: ContractErrorType,
  error: unknown,
  context?: string
): ContractError {
  const message = error instanceof Error ? error.message : String(error);
  const fullMessage = context ? `${context}: ${message}` : message;
  const originalError = error instanceof Error ? error : undefined;

  return new ContractError(type, fullMessage, { originalError }, originalError);
}

/**
 * Helper function to determine error type from network response
 */
export function getErrorTypeFromResponse(response: any): ContractErrorType {
  if (!response) {
    return ContractErrorType.NETWORK_ERROR;
  }

  const status = response.status || response.statusCode;
  const message = response.message || response.error || '';

  if (status === 404) {
    return ContractErrorType.ACCOUNT_NOT_FOUND;
  }

  if (message.includes('insufficient') || message.includes('balance')) {
    return ContractErrorType.INSUFFICIENT_BALANCE;
  }

  if (message.includes('proof') || message.includes('verification')) {
    return ContractErrorType.PROOF_VERIFICATION_FAILED;
  }

  if (message.includes('contract')) {
    return ContractErrorType.CONTRACT_ERROR;
  }

  if (status >= 500) {
    return ContractErrorType.NETWORK_ERROR;
  }

  return ContractErrorType.SUBMISSION_FAILED;
}

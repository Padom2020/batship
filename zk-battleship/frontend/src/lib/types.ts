/**
 * TypeScript interfaces for Soroban contract interactions
 */

// Transaction status types
export type TransactionStatus = 'pending' | 'confirmed' | 'failed';

// Transaction response from RPC
export interface TransactionResponse {
  txHash: string;
  status: TransactionStatus;
  result?: any;
  error?: string;
  timestamp?: number;
}

// Game creation response
export interface GameCreatedResponse {
  gameId: string;
  txHash: string;
  player1: string;
  player2: string;
  timestamp?: number;
}

// Move submission response
export interface MoveSubmittedResponse {
  moveId: string;
  txHash: string;
  coordinate: number;
  timestamp?: number;
}

// Proof verification response
export interface ProofVerifiedResponse {
  verified: boolean;
  txHash: string;
  coordinate: number;
  result: number;
  timestamp?: number;
}

// Account information for transaction building
export interface AccountInfo {
  id: string;
  sequence: string;
  balances: Array<{
    balance: string;
    asset_type: string;
  }>;
}

// Transaction envelope (signed transaction ready for submission)
export interface SignedTransaction {
  envelope: string;
  hash: string;
}

// Wallet API interface
export interface WalletAPI {
  getPublicKey(): Promise<string>;
  signTransaction(tx: string, opts: { networkPassphrase: string }): Promise<string>;
}

// Contract function parameters
export interface CreateGameParams {
  player1: string;
  player2: string;
  commitment1: string;
  commitment2: string;
}

export interface SubmitMoveParams {
  gameId: string;
  attacker: string;
  coordinate: number;
}

export interface VerifyResponseParams {
  gameId: string;
  defender: string;
  coordinate: number;
  result: number;
  proof: string;
}

// Transaction polling options
export interface PollingOptions {
  maxAttempts?: number;
  delayMs?: number;
  timeoutMs?: number;
}

// Default polling options
export const DEFAULT_POLLING_OPTIONS: PollingOptions = {
  maxAttempts: 60,
  delayMs: 1000,
  timeoutMs: 60000
};

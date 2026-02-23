# Design Document: Smart Contract Integration

## Overview

This design document outlines the architecture for integrating the Soroban smart contract with the ZK Battleship React frontend. The integration enables real on-chain game state management through Stellar transactions. The system will handle transaction building, signing via Freighter wallet, RPC submission, and response parsing while maintaining clean separation between contract interaction logic and UI components.

## Architecture

The smart contract integration follows a layered architecture:

```
┌─────────────────────────────────────────┐
│         React Components (App.tsx)      │
│    - Game state management              │
│    - User interactions                  │
└──────────────┬──────────────────────────┘
               │
┌──────────────▼──────────────────────────┐
│      Contract Service Layer             │
│  (soroban.ts / contractClient.ts)       │
│    - Transaction building               │
│    - Response parsing                   │
│    - Error handling                     │
└──────────────┬──────────────────────────┘
               │
┌──────────────▼──────────────────────────┐
│      Wallet Integration Layer           │
│  (useWallet.ts / walletService.ts)      │
│    - Freighter API calls                │
│    - Transaction signing                │
│    - Address management                 │
└──────────────┬──────────────────────────┘
               │
┌──────────────▼──────────────────────────┐
│      Stellar SDK Layer                  │
│  (@stellar/js-sdk)                      │
│    - Transaction envelope building      │
│    - RPC communication                  │
│    - Network operations                 │
└─────────────────────────────────────────┘
```

## Components and Interfaces

### 1. Contract Service (`src/lib/soroban.ts`)

Handles all Soroban contract interactions.

```typescript
interface ContractService {
  // Game creation
  createGame(
    player1: string,
    player2: string,
    commitment1: string,
    commitment2: string
  ): Promise<{ gameId: string; txHash: string }>;

  // Move submission
  submitMove(
    gameId: string,
    attacker: string,
    coordinate: number
  ): Promise<{ moveId: string; txHash: string }>;

  // Proof verification
  verifyResponse(
    gameId: string,
    defender: string,
    coordinate: number,
    result: number,
    proof: string
  ): Promise<{ verified: boolean; txHash: string }>;

  // Transaction status polling
  pollTransactionStatus(txHash: string): Promise<TransactionStatus>;
}
```

### 2. Wallet Service (`src/lib/walletService.ts`)

Manages wallet interactions and transaction signing.

```typescript
interface WalletService {
  // Get current address
  getAddress(): Promise<string>;

  // Sign transaction
  signTransaction(
    transactionEnvelope: string,
    networkPassphrase: string
  ): Promise<string>;

  // Check if wallet is connected
  isConnected(): Promise<boolean>;
}
```

### 3. Transaction Builder (`src/lib/transactionBuilder.ts`)

Constructs Soroban transactions.

```typescript
interface TransactionBuilder {
  // Build create_game transaction
  buildCreateGameTx(
    player1: string,
    player2: string,
    commitment1: string,
    commitment2: string,
    sourceAccount: Account
  ): Promise<Transaction>;

  // Build submit_move transaction
  buildSubmitMoveTx(
    gameId: string,
    attacker: string,
    coordinate: number,
    sourceAccount: Account
  ): Promise<Transaction>;

  // Build verify_response transaction
  buildVerifyResponseTx(
    gameId: string,
    defender: string,
    coordinate: number,
    result: number,
    proof: string,
    sourceAccount: Account
  ): Promise<Transaction>;
}
```

### 4. Configuration (`src/lib/config.ts`)

Centralized configuration management.

```typescript
interface SorobanConfig {
  contractId: string;
  networkPassphrase: string;
  rpcUrl: string;
  horizonUrl: string;
  network: 'testnet' | 'mainnet';
}

export const TESTNET_CONFIG: SorobanConfig = {
  contractId: "CCHFSPDMDFKL5L5LHMKTNYNNDY2DYVNACVWNTYBJSYUZSGVXLMVYNXPW",
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org:443",
  horizonUrl: "https://horizon-testnet.stellar.org",
  network: 'testnet'
};
```

## Data Models

### Transaction Response

```typescript
interface TransactionResponse {
  txHash: string;
  status: 'pending' | 'confirmed' | 'failed';
  result?: any;
  error?: string;
}

interface GameCreatedResponse {
  gameId: string;
  txHash: string;
  player1: string;
  player2: string;
}

interface MoveSubmittedResponse {
  moveId: string;
  txHash: string;
  coordinate: number;
}

interface ProofVerifiedResponse {
  verified: boolean;
  txHash: string;
  coordinate: number;
  result: number;
}
```

### Error Types

```typescript
enum ContractErrorType {
  WALLET_NOT_CONNECTED = 'WALLET_NOT_CONNECTED',
  TRANSACTION_BUILD_FAILED = 'TRANSACTION_BUILD_FAILED',
  SIGNING_FAILED = 'SIGNING_FAILED',
  SUBMISSION_FAILED = 'SUBMISSION_FAILED',
  CONFIRMATION_TIMEOUT = 'CONFIRMATION_TIMEOUT',
  CONTRACT_ERROR = 'CONTRACT_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
}

interface ContractError extends Error {
  type: ContractErrorType;
  details?: any;
}
```

## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Property 1: Transaction Envelope Validity

*For any* valid transaction parameters (player addresses, commitments, coordinates), building a transaction SHALL produce a valid Soroban transaction envelope that can be signed by a wallet.

**Validates: Requirements 1.1, 2.1, 3.2**

### Property 2: Signed Transaction Submission

*For any* signed transaction envelope, submitting it to the RPC endpoint SHALL either succeed with a transaction hash or fail with a clear error message, never silently failing.

**Validates: Requirements 1.3, 2.3, 3.4**

### Property 3: Transaction Status Polling Consistency

*For any* submitted transaction hash, polling the transaction status multiple times SHALL return consistent results (a confirmed transaction remains confirmed, a failed transaction remains failed).

**Validates: Requirements 5.2, 5.3**

### Property 4: Configuration Isolation

*For any* configuration change (contract ID, RPC endpoint, network), subsequent transactions SHALL use the new configuration without affecting previously submitted transactions.

**Validates: Requirements 6.1, 6.3, 6.4**

### Property 5: Error Message Clarity

*For any* contract error response, the system SHALL extract and display a human-readable error message that distinguishes between wallet errors, network errors, and contract-specific errors.

**Validates: Requirements 4.5, 5.5**

### Property 6: Wallet Signature Round-Trip

*For any* transaction envelope, signing it with the wallet and then submitting the signed envelope SHALL result in the contract receiving the transaction with the correct player address authenticated.

**Validates: Requirements 1.2, 2.2, 3.3**

## Error Handling

The system implements multi-level error handling:

1. **Wallet Errors**: Caught when Freighter is unavailable or user denies signing
2. **Transaction Building Errors**: Caught when parameters are invalid or account data is stale
3. **Network Errors**: Caught when RPC endpoint is unreachable
4. **Contract Errors**: Caught when contract function execution fails (e.g., invalid move)
5. **Timeout Errors**: Caught when transaction confirmation takes too long

Each error type is logged with context and displayed to the user with actionable guidance.

## Testing Strategy

### Unit Testing

- Test transaction building with various valid and invalid parameters
- Test configuration loading and updates
- Test error parsing and message generation
- Test transaction status polling logic

### Property-Based Testing

- **Property 1**: Generate random valid transaction parameters and verify envelope validity
- **Property 2**: Generate random signed transactions and verify submission behavior
- **Property 3**: Generate transaction hashes and verify polling consistency
- **Property 4**: Generate configuration changes and verify isolation
- **Property 5**: Generate contract error responses and verify message clarity
- **Property 6**: Generate transaction envelopes and verify round-trip signing

### Integration Testing

- Test full flow: wallet connection → transaction building → signing → submission
- Test transaction confirmation polling with simulated delays
- Test error recovery and retry flows
- Test with actual Stellar testnet (when contract is deployed)


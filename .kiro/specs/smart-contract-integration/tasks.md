# Implementation Plan: Smart Contract Integration

## Overview

This implementation plan breaks down the smart contract integration into discrete, manageable coding tasks. Each task builds incrementally on previous tasks, starting with foundational infrastructure and progressing to full contract interaction flows.

---

- [x] 1. Set up Soroban SDK dependencies and configuration





  - Add `@stellar/js-sdk` to package.json if not already present
  - Create `src/lib/config.ts` with `SorobanConfig` interface and `TESTNET_CONFIG` export
  - Create `src/lib/types.ts` with all TypeScript interfaces (TransactionResponse, GameCreatedResponse, etc.)
  - Create `src/lib/errors.ts` with ContractError class and error type enums
  - _Requirements: 6.1, 6.3, 6.4_

- [ ]* 1.1 Write unit tests for configuration loading
  - Test that TESTNET_CONFIG loads correctly
  - Test that configuration values are accessible
  - _Requirements: 6.1_

---

- [x] 2. Implement wallet service layer






  - Create `src/lib/walletService.ts` with WalletService interface
  - Implement `getAddress()` using Freighter API
  - Implement `signTransaction()` using Freighter wallet signing
  - Implement `isConnected()` to check wallet availability
  - Add proper error handling for wallet operations
  - _Requirements: 4.2, 4.3_

- [ ]* 2.1 Write unit tests for wallet service
  - Test address retrieval
  - Test transaction signing
  - Test connection status checking
  - _Requirements: 4.2_

---

- [x] 3. Implement transaction builder





  - Create `src/lib/transactionBuilder.ts` with TransactionBuilder class
  - Implement `buildCreateGameTx()` to construct create_game contract call
  - Implement `buildSubmitMoveTx()` to construct submit_move contract call
  - Implement `buildVerifyResponseTx()` to construct verify_response contract call
  - Add helper method to fetch source account from Horizon
  - Add proper fee estimation and transaction envelope building
  - _Requirements: 1.1, 2.1, 3.2, 4.1_

- [ ]* 3.1 Write unit tests for transaction building
  - Test create_game transaction structure
  - Test submit_move transaction structure
  - Test verify_response transaction structure
  - Test invalid parameter handling
  - _Requirements: 1.1, 2.1, 3.2_

- [ ]* 3.2 Write property test for transaction envelope validity
  - **Property 1: Transaction Envelope Validity**
  - **Validates: Requirements 1.1, 2.1, 3.2**

---

- [x] 4. Implement RPC communication layer








  - Create `src/lib/rpcClient.ts` with RPC communication functions
  - Implement `submitTransaction()` to send signed transactions to RPC endpoint
  - Implement `getTransactionStatus()` to poll transaction status
  - Implement `getAccount()` to fetch account data for transaction building
  - Add retry logic with exponential backoff for network failures
  - Add timeout handling for long-running requests
  - _Requirements: 1.3, 2.3, 3.4, 5.2_

- [ ]* 4.1 Write unit tests for RPC communication
  - Test transaction submission
  - Test status polling
  - Test account fetching
  - Test error handling and retries
  - _Requirements: 1.3, 2.3_

- [ ]* 4.2 Write property test for transaction submission consistency
  - **Property 2: Signed Transaction Submission**
  - **Validates: Requirements 1.3, 2.3, 3.4**

---

- [x] 5. Implement contract service layer












  - Create `src/lib/soroban.ts` with ContractService class
  - Implement `createGame()` orchestrating transaction building, signing, and submission
  - Implement `submitMove()` orchestrating move transaction flow
  - Implement `verifyResponse()` orchestrating proof verification flow
  - Implement `pollTransactionStatus()` for transaction confirmation
  - Add comprehensive error handling and user-friendly error messages
  - _Requirements: 1.1-1.5, 2.1-2.5, 3.1-3.6, 4.1-4.5, 5.1-5.5_

- [ ]* 5.1 Write unit tests for contract service
  - Test createGame flow
  - Test submitMove flow
  - Test verifyResponse flow
  - Test error handling and recovery
  - _Requirements: 1.1-1.5, 2.1-2.5, 3.1-3.6_

- [ ]* 5.2 Write property test for transaction status polling
  - **Property 3: Transaction Status Polling Consistency**
  - **Validates: Requirements 5.2, 5.3**

- [ ]* 5.3 Write property test for configuration isolation
  - **Property 4: Configuration Isolation**
  - **Validates: Requirements 6.1, 6.3, 6.4**

- [ ]* 5.4 Write property test for error message clarity
  - **Property 5: Error Message Clarity**
  - **Validates: Requirements 4.5, 5.5**

- [ ]* 5.5 Write property test for wallet signature round-trip
  - **Property 6: Wallet Signature Round-Trip**
  - **Validates: Requirements 1.2, 2.2, 3.3**

---

- [x] 6. Update App.tsx to use contract service





  - Import ContractService and initialize it
  - Update `handleCommitBoard()` to call `contractService.createGame()` instead of stub
  - Update `handleAttack()` to call `contractService.submitMove()` and `contractService.verifyResponse()`
  - Add loading states for transaction submission
  - Add error handling and user feedback for contract operations
  - Update message display to show transaction hashes and status
  - _Requirements: 1.1-1.5, 2.1-2.5, 3.1-3.6_

- [ ]* 6.1 Write integration tests for App.tsx contract flows
  - Test game creation flow end-to-end
  - Test move submission flow end-to-end
  - Test proof verification flow end-to-end
  - _Requirements: 1.1-1.5, 2.1-2.5, 3.1-3.6_

---

- [x] 7. Update stellar.ts to remove stubs and integrate with contract service






  - Remove stub implementations of `submitCommitment()` and `verifyResponse()`
  - Update `submitCommitment()` to call `contractService.createGame()`
  - Update `verifyResponse()` to call `contractService.verifyResponse()`
  - Ensure backward compatibility with existing App.tsx calls
  - _Requirements: 1.1-1.5, 2.1-2.5, 3.1-3.6_

---

- [x] 8. Checkpoint - Ensure all tests pass





  - Ensure all tests pass, ask the user if questions arise.

---

- [x] 9. Update useWallet hook to provide contract service





  - Modify `useWallet()` hook to initialize and return ContractService instance
  - Ensure wallet connection state is properly managed
  - Add error handling for wallet connection failures
  - _Requirements: 4.2, 4.3_

---

- [x] 10. Add transaction status UI components






  - Create `src/components/TransactionStatus.tsx` to display transaction status
  - Show pending, confirmed, and failed states
  - Display transaction hash with link to Stellar Expert
  - Add retry button for failed transactions
  - _Requirements: 5.1, 5.3, 5.4_

---

- [x] 11. Add configuration management UI






  - Create `src/components/ConfigManager.tsx` for updating contract configuration
  - Allow switching between testnet and mainnet (when available)
  - Display current contract ID and RPC endpoint
  - Add validation for configuration changes
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

---

- [x] 12. Final Checkpoint - Ensure all tests pass






  - Ensure all tests pass, ask the user if questions arise.

---

- [x] 13. Documentation and deployment guide






  - Update README.md with contract integration instructions
  - Document how to deploy contract and update contract ID
  - Document how to switch between testnet and mainnet
  - Add troubleshooting guide for common contract errors
  - _Requirements: 6.1, 6.2_


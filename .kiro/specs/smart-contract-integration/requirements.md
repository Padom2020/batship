# Requirements Document: Smart Contract Integration

## Introduction

The ZK Battleship application currently has stub implementations for smart contract interactions. This feature specification defines the requirements for integrating the Soroban smart contract with the React frontend, enabling real on-chain game state management, commitment verification, and proof validation. The integration will allow players to create games, submit moves, and verify ZK proofs through actual blockchain transactions on the Stellar network.

## Glossary

- **Soroban**: Stellar's smart contract platform for executing contracts on the Stellar blockchain
- **Commitment**: A cryptographic hash of a player's board state, stored on-chain to prove board consistency
- **ZK Proof**: A zero-knowledge proof that demonstrates a hit/miss response is valid without revealing the board
- **Transaction**: A signed request to execute a smart contract function on the Stellar network
- **RPC**: Remote Procedure Call endpoint for communicating with the Stellar network
- **Testnet**: Stellar's test network for development and testing
- **Freighter**: A browser wallet extension for signing Stellar transactions
- **Contract ID**: The unique identifier of a deployed Soroban smart contract on the network
- **Envelope**: A signed transaction ready to be submitted to the network

## Requirements

### Requirement 1

**User Story:** As a player, I want to create a game on-chain with my opponent so that the game state is recorded and verified by the blockchain.

#### Acceptance Criteria

1. WHEN a player places all ships and clicks "GENERATE COMMITMENT" THEN the system SHALL build a Soroban transaction calling the `create_game` contract function with both players' addresses and board commitments
2. WHEN the transaction is built THEN the system SHALL sign the transaction using the connected Freighter wallet
3. WHEN the transaction is signed THEN the system SHALL submit the transaction to the Stellar testnet RPC endpoint
4. WHEN the transaction is successfully submitted THEN the system SHALL store the returned game ID and display a success message with the transaction hash
5. IF the transaction fails THEN the system SHALL display an error message with the failure reason and allow the player to retry

### Requirement 2

**User Story:** As a player, I want to submit my attack move to the contract so that the game state is updated on-chain.

#### Acceptance Criteria

1. WHEN a player clicks on an enemy board cell to attack THEN the system SHALL build a Soroban transaction calling the `submit_move` contract function with the player's address and target coordinate
2. WHEN the move transaction is built THEN the system SHALL sign it using the connected Freighter wallet
3. WHEN the move transaction is signed THEN the system SHALL submit it to the Stellar testnet RPC endpoint
4. WHEN the move is successfully recorded THEN the system SHALL update the local game state and display the move confirmation
5. IF the move submission fails THEN the system SHALL display an error and allow the player to retry the attack

### Requirement 3

**User Story:** As a player, I want to verify my hit/miss response on-chain using a ZK proof so that my opponent can trust the result without seeing my board.

#### Acceptance Criteria

1. WHEN a player's move is attacked THEN the system SHALL generate a ZK proof proving the hit/miss result is consistent with the committed board
2. WHEN the proof is generated THEN the system SHALL build a Soroban transaction calling the `verify_response` contract function with the coordinate, result, and proof
3. WHEN the verification transaction is built THEN the system SHALL sign it using the connected Freighter wallet
4. WHEN the verification transaction is signed THEN the system SHALL submit it to the Stellar testnet RPC endpoint
5. WHEN the proof is verified on-chain THEN the system SHALL display a confirmation that the response was cryptographically verified
6. IF proof verification fails THEN the system SHALL display an error indicating the proof was invalid

### Requirement 4

**User Story:** As a developer, I want the contract interaction layer to be properly abstracted so that the code is maintainable and testable.

#### Acceptance Criteria

1. WHEN building transactions THEN the system SHALL use the `@stellar/js-sdk` library to construct valid Soroban transactions
2. WHEN signing transactions THEN the system SHALL use the Freighter wallet API to sign transactions with the player's private key
3. WHEN submitting transactions THEN the system SHALL use the configured RPC endpoint to submit transactions to the network
4. WHEN handling responses THEN the system SHALL parse contract responses and extract relevant data (game ID, transaction hash, etc.)
5. WHEN errors occur THEN the system SHALL provide clear error messages distinguishing between network errors, contract errors, and wallet errors

### Requirement 5

**User Story:** As a player, I want the application to handle network latency and transaction confirmation gracefully so that I have visibility into transaction status.

#### Acceptance Criteria

1. WHEN a transaction is submitted THEN the system SHALL display a loading state indicating the transaction is pending
2. WHILE a transaction is pending THEN the system SHALL poll the RPC endpoint to check transaction status
3. WHEN a transaction is confirmed THEN the system SHALL update the UI to reflect the confirmed state
4. WHEN a transaction times out THEN the system SHALL display a timeout error and allow the player to check the transaction status manually
5. IF a transaction is rejected by the network THEN the system SHALL display the rejection reason and allow the player to retry

### Requirement 6

**User Story:** As a developer, I want the contract configuration to be easily updatable so that the application can work with different contract deployments.

#### Acceptance Criteria

1. WHEN the application starts THEN the system SHALL load the contract configuration (contract ID, network, RPC endpoint) from a centralized configuration object
2. WHEN deploying to a different network THEN the system SHALL allow updating the configuration without modifying application code
3. WHEN the contract ID changes THEN the system SHALL use the new contract ID for all subsequent transactions
4. WHEN the RPC endpoint changes THEN the system SHALL use the new endpoint for all network communication
5. WHEN the network passphrase changes THEN the system SHALL use the new passphrase for transaction signing


# ZK Battleship on Stellar

A trustless, zero-knowledge Battleship game where players prove hit/miss responses on-chain without revealing their board.

## How It Works

1. **Setup**: Players place ships and commit to their board (hash stored on-chain)
2. **Attack**: Each turn, the defending player generates a ZK proof proving their hit/miss answer is consistent with their committed board
3. **Verification**: Soroban contract verifies the proof on-chain
4. **Win**: First player to sink all opponent ships wins

## Project Structure

```
zk-battleship/
├── circuits/          # Noir ZK circuits
├── contracts/         # Soroban smart contract
├── frontend/          # React UI
└── README.md
```

## Quick Start

### Prerequisites
- Noir (latest)
- Rust + Soroban CLI
- Node.js 18+
- Freighter wallet (for on-chain gameplay)

### Day 1: ZK Circuit
```bash
cd circuits/battleship
nargo test
```

### Day 2: Soroban Contract
```bash
cd contracts/battleship
soroban contract build
soroban contract deploy --network testnet
```

### Day 3: Frontend
```bash
cd frontend
npm install
npm run dev
```

## Tech Stack
- **ZK**: Noir + Barretenberg
- **Smart Contract**: Soroban (Rust)
- **Frontend**: React + TypeScript
- **Blockchain**: Stellar Protocol 25

---

## Smart Contract Integration Guide

### Overview

The frontend integrates with the Soroban smart contract to enable on-chain game state management. Players can create games, submit moves, and verify ZK proofs through blockchain transactions on the Stellar network.

### Wallet Setup

Before playing with on-chain transactions, you need to set up a Stellar wallet:

1. **Install Freighter Wallet**
   - Download from https://www.freighter.app/
   - Add the extension to your browser
   - Create or import a Stellar account

2. **Fund Your Account**
   - For testnet: Use the [Stellar Testnet Friendbot](https://developers.stellar.org/docs/tools/friendbot)
   - For mainnet: Transfer XLM to your account from an exchange

3. **Connect in the App**
   - Click the "🔗 CONNECT WALLET" button in the app
   - Approve the connection in your Freighter wallet
   - Your public key will display once connected

For detailed wallet setup instructions, see [WALLET_SETUP.md](./frontend/WALLET_SETUP.md).

### Contract Configuration

The contract configuration is centralized in `frontend/src/lib/config.ts`. This file contains network settings, RPC endpoints, and contract IDs.

#### Current Configuration

```typescript
export interface SorobanConfig {
  contractId: string;           // Deployed contract ID
  networkPassphrase: string;    // Network identifier
  rpcUrl: string;               // Soroban RPC endpoint
  horizonUrl: string;           // Horizon API endpoint
  network: 'testnet' | 'mainnet';
}
```

#### Testnet Configuration (Default)

```typescript
export const TESTNET_CONFIG: SorobanConfig = {
  contractId: "CCHFSPDMDFKL5L5LHMKTNYNNDY2DYVNACVWNTYBJSYUZSGVXLMVYNXPW",
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org:443",
  horizonUrl: "https://horizon-testnet.stellar.org",
  network: 'testnet'
};
```

### Deploying the Contract

#### Step 1: Build the Contract

```bash
cd contracts/battleship
soroban contract build
```

#### Step 2: Deploy to Testnet

```bash
soroban contract deploy \
  --network testnet \
  --source <your-account-secret-key> \
  --wasm target/wasm32-unknown-unknown/release/battleship.wasm
```

This command will output the contract ID. Save this for the next step.

#### Step 3: Deploy to Mainnet (Production)

```bash
soroban contract deploy \
  --network public \
  --source <your-account-secret-key> \
  --wasm target/wasm32-unknown-unknown/release/battleship.wasm
```

**⚠️ Warning**: Mainnet deployments use real XLM. Ensure you have sufficient balance for deployment fees.

### Updating the Contract ID

After deploying the contract, update the configuration:

1. **For Testnet**:
   - Open `frontend/src/lib/config.ts`
   - Replace the `contractId` in `TESTNET_CONFIG` with your deployed contract ID
   - Save the file

2. **For Mainnet**:
   - Open `frontend/src/lib/config.ts`
   - Update the `contractId` in `MAINNET_CONFIG` with your deployed contract ID
   - Update `DEFAULT_CONFIG` to point to `MAINNET_CONFIG` if switching to mainnet

Example:
```typescript
export const TESTNET_CONFIG: SorobanConfig = {
  contractId: "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4",
  // ... rest of config
};
```

### Switching Between Testnet and Mainnet

#### Option 1: Update Default Configuration

Edit `frontend/src/lib/config.ts`:

```typescript
// Change this line:
export const DEFAULT_CONFIG = TESTNET_CONFIG;

// To this:
export const DEFAULT_CONFIG = MAINNET_CONFIG;
```

#### Option 2: Use Configuration Manager UI

The app includes a `ConfigManager` component that allows switching networks at runtime:

1. Click the **⚙️ Settings** button in the app
2. Select your desired network (Testnet or Mainnet)
3. Verify the contract ID and RPC endpoint
4. Click **Save Configuration**

The new configuration will be used for all subsequent transactions.

#### Network Differences

| Aspect | Testnet | Mainnet |
|--------|---------|---------|
| **Network Passphrase** | `Test SDF Network ; September 2015` | `Public Global Stellar Network ; September 2015` |
| **RPC Endpoint** | `https://soroban-testnet.stellar.org:443` | `https://soroban-mainnet.stellar.org:443` |
| **Horizon Endpoint** | `https://horizon-testnet.stellar.org` | `https://horizon.stellar.org` |
| **Friendbot** | Available | Not available |
| **Real XLM** | No (test XLM) | Yes (real XLM) |

### Troubleshooting Common Contract Errors

#### Wallet Errors

**Error: "Wallet not connected"**
- **Cause**: Freighter wallet is not connected
- **Solution**:
  1. Click the "🔗 CONNECT WALLET" button
  2. Approve the connection in your Freighter wallet
  3. Ensure Freighter is installed and enabled in your browser

**Error: "Transaction signing was denied"**
- **Cause**: You rejected the transaction in your wallet
- **Solution**:
  1. Click the action again (create game, submit move, etc.)
  2. Approve the transaction when prompted in Freighter
  3. Check that you're using the correct account

#### Network Errors

**Error: "Network error. Please check your connection and try again."**
- **Cause**: RPC endpoint is unreachable or network is down
- **Solution**:
  1. Check your internet connection
  2. Verify the RPC endpoint is correct in `ConfigManager`
  3. Check [Stellar Status](https://status.stellar.org/) for network issues
  4. Try again in a few moments

**Error: "Failed to submit transaction to the network"**
- **Cause**: Transaction submission failed at the RPC endpoint
- **Solution**:
  1. Check that your account has sufficient XLM for fees
  2. Verify the contract ID is correct
  3. Check the transaction status manually on [Stellar Expert](https://stellar.expert/)
  4. Try the action again

#### Account Errors

**Error: "Account not found on the network"**
- **Cause**: Your account doesn't exist on the network yet
- **Solution**:
  1. For testnet: Use [Stellar Friendbot](https://developers.stellar.org/docs/tools/friendbot) to fund your account
  2. For mainnet: Transfer XLM to your account from an exchange
  3. Wait a few moments for the account to be created
  4. Try the action again

**Error: "Insufficient balance to pay transaction fees"**
- **Cause**: Your account doesn't have enough XLM for transaction fees
- **Solution**:
  1. For testnet: Use Friendbot to add more test XLM
  2. For mainnet: Transfer more XLM to your account
  3. Each transaction requires a small fee (typically 0.00001 XLM)

#### Contract Errors

**Error: "Contract error: Invalid move"**
- **Cause**: The move you submitted violates game rules
- **Solution**:
  1. Verify you're attacking a valid coordinate
  2. Ensure you haven't already attacked that coordinate
  3. Check that the game is still active
  4. Try a different coordinate

**Error: "Proof verification failed"**
- **Cause**: The ZK proof is invalid or doesn't match the committed board
- **Solution**:
  1. Ensure your board commitment is correct
  2. Verify the proof was generated correctly
  3. Check that you're responding to the correct attack coordinate
  4. Try generating a new proof

#### Configuration Errors

**Error: "Failed to build transaction"**
- **Cause**: Invalid configuration or parameters
- **Solution**:
  1. Verify the contract ID is correct in `ConfigManager`
  2. Check that the network passphrase matches your network
  3. Ensure all required parameters are provided
  4. Check the browser console for detailed error messages

**Error: "Transaction confirmation timed out"**
- **Cause**: Transaction took too long to confirm
- **Solution**:
  1. Check the transaction status on [Stellar Expert](https://stellar.expert/)
  2. If confirmed: The transaction succeeded, refresh the app
  3. If pending: Wait a bit longer and check again
  4. If failed: Try the action again

### Debugging

#### Enable Debug Logging

The contract service logs detailed information to the browser console. Open the developer console (F12) to see:

- Transaction building steps
- Wallet signing events
- RPC submission details
- Transaction status polling
- Error details with context

#### Check Transaction Status

To manually check a transaction status:

1. Copy the transaction hash from the app message
2. Visit [Stellar Expert](https://stellar.expert/)
3. Paste the transaction hash in the search bar
4. View the transaction details and status

#### Common Debug Patterns

```typescript
// Check wallet connection
console.log(window.freighter);

// Check configuration
import { DEFAULT_CONFIG } from './lib/config';
console.log(DEFAULT_CONFIG);

// Check error details
// Errors include type, message, and user-friendly messages
```

### Support Resources

- **Stellar Documentation**: https://developers.stellar.org/
- **Soroban Docs**: https://developers.stellar.org/docs/learn/soroban
- **Freighter Wallet**: https://www.freighter.app/
- **Stellar Expert**: https://stellar.expert/ (transaction explorer)
- **Stellar Status**: https://status.stellar.org/ (network status)

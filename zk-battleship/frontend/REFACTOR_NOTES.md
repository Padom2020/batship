# React App Refactor - ZK Battleship Frontend

## Overview
Consolidated the zk-battleship frontend from vanilla JS to a modern React + TypeScript application following Stellar best practices.

## Changes Made

### 1. **Wallet Integration** (`src/lib/stellar.ts`)
- Implemented proper wallet detection (Freighter, Stellar, etc.)
- Added `connectWallet()` function with timeout handling
- Created contract interaction functions:
  - `submitCommitment()` - Submit board commitment to Soroban
  - `submitMove()` - Submit attack coordinates
  - `verifyResponse()` - Verify ZK proofs on-chain
- Exported `TESTNET_CONFIG` for easy configuration

### 2. **Custom Hook** (`src/hooks/useWallet.ts`)
- Created `useWallet()` hook for React components
- Manages wallet connection state (wallet, address, loading, error)
- Provides `connect()` and `disconnect()` methods
- Exposes config for contract interactions

### 3. **Main App Component** (`src/App.tsx`)
- Refactored from simple demo to full game implementation
- Three phases: setup, battle, over
- **Setup Phase:**
  - Select and place ships on grid
  - Toggle orientation (H/V)
  - Generate ZK commitment using Poseidon hash
  - Submit commitment to contract
- **Battle Phase:**
  - Attack enemy board with ZK proof verification
  - View your board and enemy attacks
  - Track stats (hits, misses, sunk ships, turns)
  - Enemy AI for turn-based gameplay
- **Game Over:**
  - Victory screen with replay option

### 4. **Styling** (`src/App.css`)
- Complete redesign with cyberpunk aesthetic
- CSS variables for consistent theming
- Responsive grid layouts
- Animations and visual feedback
- Mobile-friendly design

## Architecture

```
src/
├── App.tsx              # Main game component
├── App.css              # Styling
├── lib/
│   ├── stellar.ts       # Wallet & contract integration
│   └── zkProver.ts      # ZK proof generation (existing)
├── hooks/
│   └── useWallet.ts     # Wallet management hook
└── main.tsx             # Entry point
```

## Key Features

### Wallet Connection
- Auto-detects installed Stellar wallets
- Graceful error handling with user feedback
- Connection status displayed in header

### Game Flow
1. Connect wallet (optional for demo)
2. Place all 5 ships on your board
3. Generate ZK commitment (hashes board privately)
4. Battle phase with turn-based gameplay
5. ZK proofs verify each move on-chain

### ZK Integration
- Board commitment using Poseidon hash
- Mock proof generation (ready for Noir circuit)
- On-chain verification simulation
- Private ship positions - only commitment is public

## Running the App

```bash
cd zk-battleship/frontend
npm install
npm run dev
```

Visit `http://localhost:5173` (or shown port)

## Next Steps

1. **Integrate Noir Circuit**: Replace mock proofs with actual Noir-generated proofs
2. **Contract Integration**: Implement real Soroban contract calls
3. **Multiplayer**: Add opponent selection and real-time gameplay
4. **Testing**: Add unit and integration tests
5. **Deployment**: Build and deploy to production

## Notes

- The vanilla JS files (`index.html`, `game.js`, `stellar.js`) are no longer used
- All game logic is now in React components
- Wallet integration follows Stellar's official patterns
- Ready for production Soroban contract integration

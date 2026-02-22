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

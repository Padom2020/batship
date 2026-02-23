/**
 * Soroban Smart Contract Configuration
 * Centralized configuration for contract interactions
 */

export interface SorobanConfig {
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

// Placeholder for mainnet config (to be populated when contract is deployed to mainnet)
export const MAINNET_CONFIG: SorobanConfig = {
  contractId: "",
  networkPassphrase: "Public Global Stellar Network ; September 2015",
  rpcUrl: "https://soroban-mainnet.stellar.org:443",
  horizonUrl: "https://horizon.stellar.org",
  network: 'mainnet'
};

// Default to testnet
export const DEFAULT_CONFIG = TESTNET_CONFIG;

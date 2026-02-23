// Stellar Soroban contract interaction
// This module provides backward-compatible wrappers around the ContractService
// for legacy code that still uses the old stellar.ts API

import { getContractService } from "./soroban";
import { ContractError } from "./errors";

/**
 * Submit board commitment to contract
 * 
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5
 * 
 * @param commitment - Player's board commitment hash
 * @param salt - Salt used for commitment
 * @returns Game ID from the contract
 */
export async function submitCommitment(
  commitment: string,
  salt: string
): Promise<string> {
  try {
    console.log("// Submitting commitment to contract...");

    const contractService = getContractService();

    // For demo purposes, use placeholder addresses
    const playerAddress = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";
    const opponentAddress = playerAddress;

    // Generate opponent commitment deterministically from salt
    const opponentCommitment = `0x${Math.abs(parseInt(salt) * 31).toString(16).padStart(64, '0')}`;

    console.log("// Creating game on-chain with both commitments...");

    const response = await contractService.createGame(
      playerAddress,
      opponentAddress,
      commitment,
      opponentCommitment
    );

    console.log(`✓ Commitment submitted to contract`);
    console.log(`📝 Game ID: ${response.gameId}`);
    console.log(`📝 Transaction: ${response.txHash}`);

    return response.gameId;
  } catch (error) {
    if (error instanceof ContractError) {
      console.error("Contract error:", error.message);
    } else {
      console.error("Contract error:", error);
    }
    throw error;
  }
}

/**
 * Submit a move (coordinate) to the contract
 * 
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5
 * 
 * @param gameId - ID of the game
 * @param coordinate - Target coordinate for the move
 * @returns Move ID from the contract
 */
export async function submitMove(
  gameId: string,
  coordinate: number
): Promise<string> {
  try {
    console.log(`// Submitting move to contract...`);

    const contractService = getContractService();
    const playerAddress = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";

    const response = await contractService.submitMove(gameId, playerAddress, coordinate);

    console.log("✓ Move recorded on-chain");
    console.log(`📝 Move ID: ${response.moveId}`);
    console.log(`📝 Transaction: ${response.txHash}`);

    return response.moveId;
  } catch (error) {
    if (error instanceof ContractError) {
      console.error("Contract error:", error.message);
    } else {
      console.error("Contract error:", error);
    }
    throw error;
  }
}

/**
 * Verify a ZK proof on-chain
 * 
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6
 * 
 * @param gameId - ID of the game
 * @param coordinate - Coordinate that was attacked
 * @param result - Result of the attack (1 for hit, 0 for miss)
 * @param proof - ZK proof of the result
 * @returns True if proof was verified, false otherwise
 */
export async function verifyResponse(
  gameId: string,
  coordinate: number,
  result: number,
  proof: string
): Promise<boolean> {
  try {
    console.log("// Verifying proof on-chain...");

    const contractService = getContractService();
    const playerAddress = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";

    const response = await contractService.verifyResponse(
      gameId,
      playerAddress,
      coordinate,
      result,
      proof
    );

    console.log("✓ Proof verified on-chain via BN254");
    console.log(`📝 Verified: ${response.verified}`);
    console.log(`📝 Transaction: ${response.txHash}`);

    return response.verified;
  } catch (error) {
    if (error instanceof ContractError) {
      console.error("Verification failed:", error.message);
    } else {
      console.error("Verification failed:", error);
    }
    throw error;
  }
}

// ZK Proof generation for Battleship
// Uses Noir + Barretenberg to generate proofs
// For now, using mock proofs until circuit is compiled

export interface ProofInput {
  board: number[];
  salt: bigint;
  commitment: bigint;
  coordinate: number;
  result: number;
}

export interface GeneratedProof {
  proof: string;
  publicInputs: {
    commitment: string;
    coordinate: number;
    result: number;
  };
}

/**
 * Generate a ZK proof that a hit/miss answer is correct
 * Currently returns a mock proof for demo purposes
 */
export async function generateHitMissProof(input: ProofInput): Promise<GeneratedProof> {
  // Simulate proof generation delay
  await new Promise((resolve) => setTimeout(resolve, 500));

  // Generate a mock proof (in production, this would use Barretenberg)
  const mockProof = "0x" + Array(256).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join("");

  return {
    proof: mockProof,
    publicInputs: {
      commitment: input.commitment.toString(16),
      coordinate: input.coordinate,
      result: input.result,
    },
  };
}

/**
 * Hash a board + salt to create a commitment
 * Uses a simple hash for demo (not cryptographically secure)
 */
export async function hashBoard(board: number[], salt: bigint): Promise<bigint> {
  // Simulate hashing delay
  await new Promise((resolve) => setTimeout(resolve, 300));

  // Simple deterministic hash
  let hash = 5381n;
  for (let i = 0; i < board.length; i++) {
    hash = ((hash << 5n) + hash) ^ BigInt(board[i]);
  }
  hash = ((hash << 5n) + hash) ^ salt;

  return hash & ((1n << 256n) - 1n); // Keep it 256-bit
}

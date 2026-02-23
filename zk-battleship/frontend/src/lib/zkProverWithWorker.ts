/**
 * ZK Prover with Web Worker Support
 * Provides both direct and worker-based proof generation
 */

import { ProofInput, GeneratedProof } from './zkProver';

/**
 * Generate proof using Web Worker (non-blocking)
 * Recommended for production use
 */
export async function generateProofWithWorker(input: ProofInput): Promise<GeneratedProof> {
  return new Promise((resolve, reject) => {
    // Create worker
    const worker = new Worker(
      new URL('./zkWorker.ts', import.meta.url),
      { type: 'module' }
    );

    const requestId = Math.random().toString(36).substring(7);
    const timeout = setTimeout(() => {
      worker.terminate();
      reject(new Error('Proof generation timed out after 30 seconds'));
    }, 30000);

    // Handle worker messages
    worker.onmessage = (event) => {
      clearTimeout(timeout);
      const { type, id, proof, error } = event.data;

      if (id !== requestId) return;

      if (type === 'success' && proof) {
        worker.terminate();
        resolve(proof);
      } else if (type === 'error') {
        worker.terminate();
        reject(new Error(error || 'Proof generation failed'));
      }
    };

    // Handle worker errors
    worker.onerror = (error) => {
      clearTimeout(timeout);
      worker.terminate();
      reject(new Error(`Worker error: ${error.message}`));
    };

    // Send proof request to worker
    worker.postMessage({
      type: 'generate',
      data: input,
      id: requestId
    });
  });
}

/**
 * Generate proof with progress callback
 */
export async function generateProofWithProgress(
  input: ProofInput,
  onProgress?: (stage: string, progress: number) => void
): Promise<GeneratedProof> {
  const stages = [
    { name: 'Initializing backend', progress: 0 },
    { name: 'Loading circuit', progress: 20 },
    { name: 'Generating witness', progress: 40 },
    { name: 'Computing proof', progress: 60 },
    { name: 'Finalizing', progress: 90 },
    { name: 'Complete', progress: 100 }
  ];

  let currentStage = 0;
  const updateProgress = () => {
    if (onProgress && currentStage < stages.length) {
      const stage = stages[currentStage];
      onProgress(stage.name, stage.progress);
      currentStage++;
    }
  };

  // Simulate progress updates
  const progressInterval = setInterval(updateProgress, 500);

  try {
    const proof = await generateProofWithWorker(input);
    clearInterval(progressInterval);
    if (onProgress) {
      onProgress('Complete', 100);
    }
    return proof;
  } catch (error) {
    clearInterval(progressInterval);
    throw error;
  }
}

/**
 * Batch generate multiple proofs
 * Useful for pre-computing proofs for all possible attacks
 */
export async function generateProofBatch(
  inputs: ProofInput[],
  onProgress?: (completed: number, total: number) => void
): Promise<GeneratedProof[]> {
  const results: GeneratedProof[] = [];
  
  for (let i = 0; i < inputs.length; i++) {
    try {
      const proof = await generateProofWithWorker(inputs[i]);
      results.push(proof);
      
      if (onProgress) {
        onProgress(i + 1, inputs.length);
      }
    } catch (error) {
      console.error(`Failed to generate proof ${i + 1}/${inputs.length}:`, error);
      throw error;
    }
  }
  
  return results;
}

/**
 * Pre-compute proofs for all board coordinates
 * Can be done during opponent's turn
 */
export async function precomputeAllProofs(
  board: number[],
  salt: bigint,
  commitment: bigint,
  onProgress?: (completed: number, total: number) => void
): Promise<Map<number, GeneratedProof>> {
  const proofMap = new Map<number, GeneratedProof>();
  
  // Generate proofs for all 100 coordinates
  const inputs: ProofInput[] = [];
  for (let coordinate = 0; coordinate < 100; coordinate++) {
    inputs.push({
      board,
      salt,
      commitment,
      coordinate,
      result: board[coordinate]
    });
  }
  
  // Generate in batches to avoid overwhelming the system
  const batchSize = 10;
  for (let i = 0; i < inputs.length; i += batchSize) {
    const batch = inputs.slice(i, Math.min(i + batchSize, inputs.length));
    const batchProofs = await generateProofBatch(batch, onProgress);
    
    // Store in map
    for (let j = 0; j < batchProofs.length; j++) {
      proofMap.set(i + j, batchProofs[j]);
    }
  }
  
  return proofMap;
}

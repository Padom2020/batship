/**
 * Web Worker for ZK Proof Generation
 * Offloads heavy computation to prevent UI blocking
 */

import { generateHitMissProof, ProofInput, GeneratedProof } from './zkProver';

// Worker message types
interface ProofRequest {
  type: 'generate';
  data: ProofInput;
  id: string;
}

interface ProofResponse {
  type: 'success' | 'error';
  id: string;
  proof?: GeneratedProof;
  error?: string;
}

// Handle messages from main thread
self.onmessage = async (event: MessageEvent<ProofRequest>) => {
  const { type, data, id } = event.data;

  if (type === 'generate') {
    try {
      console.log(`[Worker ${id}] Starting proof generation...`);
      const proof = await generateHitMissProof(data);
      
      const response: ProofResponse = {
        type: 'success',
        id,
        proof
      };
      
      console.log(`[Worker ${id}] Proof generated successfully`);
      self.postMessage(response);
    } catch (error) {
      const response: ProofResponse = {
        type: 'error',
        id,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
      
      console.error(`[Worker ${id}] Proof generation failed:`, error);
      self.postMessage(response);
    }
  }
};

export {};

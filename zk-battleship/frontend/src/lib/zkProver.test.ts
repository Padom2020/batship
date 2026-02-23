/**
 * Tests for ZK Proof Generation
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { hashBoard, generateHitMissProof, generateSecureSalt, verifyProof } from './zkProver';

describe('ZK Prover', () => {
  describe('generateSecureSalt', () => {
    it('should generate a 256-bit salt', () => {
      const salt = generateSecureSalt();
      expect(typeof salt).toBe('bigint');
      expect(salt).toBeGreaterThan(0n);
      // Should be less than 2^256
      expect(salt).toBeLessThan(1n << 256n);
    });

    it('should generate different salts each time', () => {
      const salt1 = generateSecureSalt();
      const salt2 = generateSecureSalt();
      expect(salt1).not.toBe(salt2);
    });
  });

  describe('hashBoard', () => {
    it('should hash an empty board', async () => {
      const board = Array(100).fill(0);
      const salt = 12345n;
      const commitment = await hashBoard(board, salt);
      
      expect(typeof commitment).toBe('bigint');
      expect(commitment).toBeGreaterThan(0n);
    });

    it('should produce different hashes for different boards', async () => {
      const board1 = Array(100).fill(0);
      const board2 = Array(100).fill(0);
      board2[42] = 1;
      
      const salt = 12345n;
      const commitment1 = await hashBoard(board1, salt);
      const commitment2 = await hashBoard(board2, salt);
      
      expect(commitment1).not.toBe(commitment2);
    });

    it('should produce different hashes for different salts', async () => {
      const board = Array(100).fill(0);
      board[42] = 1;
      
      const commitment1 = await hashBoard(board, 12345n);
      const commitment2 = await hashBoard(board, 67890n);
      
      expect(commitment1).not.toBe(commitment2);
    });

    it('should be deterministic', async () => {
      const board = Array(100).fill(0);
      board[42] = 1;
      const salt = 12345n;
      
      const commitment1 = await hashBoard(board, salt);
      const commitment2 = await hashBoard(board, salt);
      
      expect(commitment1).toBe(commitment2);
    });
  });

  describe('generateHitMissProof', () => {
    it('should generate a proof for a hit', async () => {
      const board = Array(100).fill(0);
      board[42] = 1;
      const salt = 12345n;
      const commitment = await hashBoard(board, salt);
      
      const proof = await generateHitMissProof({
        board,
        salt,
        commitment,
        coordinate: 42,
        result: 1
      });
      
      expect(proof).toBeDefined();
      expect(proof.proof).toMatch(/^0x[0-9a-f]+$/i);
      expect(proof.publicInputs.coordinate).toBe(42);
      expect(proof.publicInputs.result).toBe(1);
    }, 10000); // 10 second timeout for proof generation

    it('should generate a proof for a miss', async () => {
      const board = Array(100).fill(0);
      board[42] = 1;
      const salt = 12345n;
      const commitment = await hashBoard(board, salt);
      
      const proof = await generateHitMissProof({
        board,
        salt,
        commitment,
        coordinate: 7,
        result: 0
      });
      
      expect(proof).toBeDefined();
      expect(proof.proof).toMatch(/^0x[0-9a-f]+$/i);
      expect(proof.publicInputs.coordinate).toBe(7);
      expect(proof.publicInputs.result).toBe(0);
    }, 10000);

    it('should reject invalid board size', async () => {
      const board = Array(50).fill(0); // Wrong size
      const salt = 12345n;
      const commitment = await hashBoard(Array(100).fill(0), salt);
      
      await expect(
        generateHitMissProof({
          board,
          salt,
          commitment,
          coordinate: 42,
          result: 1
        })
      ).rejects.toThrow('Board must be exactly 100 cells');
    });

    it('should reject invalid coordinate', async () => {
      const board = Array(100).fill(0);
      const salt = 12345n;
      const commitment = await hashBoard(board, salt);
      
      await expect(
        generateHitMissProof({
          board,
          salt,
          commitment,
          coordinate: 100, // Out of bounds
          result: 0
        })
      ).rejects.toThrow('Coordinate must be between 0 and 99');
    });

    it('should reject invalid result', async () => {
      const board = Array(100).fill(0);
      const salt = 12345n;
      const commitment = await hashBoard(board, salt);
      
      await expect(
        generateHitMissProof({
          board,
          salt,
          commitment,
          coordinate: 42,
          result: 2 // Invalid result
        })
      ).rejects.toThrow('Result must be 0 (miss) or 1 (hit)');
    });
  });

  describe('verifyProof', () => {
    it('should verify a valid proof', async () => {
      const board = Array(100).fill(0);
      board[42] = 1;
      const salt = 12345n;
      const commitment = await hashBoard(board, salt);
      
      const proof = await generateHitMissProof({
        board,
        salt,
        commitment,
        coordinate: 42,
        result: 1
      });
      
      const isValid = await verifyProof(proof.proof, proof.publicInputs);
      expect(isValid).toBe(true);
    }, 15000);

    it('should reject an invalid proof', async () => {
      const board = Array(100).fill(0);
      board[42] = 1;
      const salt = 12345n;
      const commitment = await hashBoard(board, salt);
      
      // Generate proof for coordinate 42
      const proof = await generateHitMissProof({
        board,
        salt,
        commitment,
        coordinate: 42,
        result: 1
      });
      
      // Try to verify with different public inputs
      const isValid = await verifyProof(proof.proof, {
        commitment: proof.publicInputs.commitment,
        coordinate: 7, // Different coordinate
        result: 0
      });
      
      expect(isValid).toBe(false);
    }, 15000);
  });

  describe('Integration', () => {
    it('should complete full proof workflow', async () => {
      // 1. Create board
      const board = Array(100).fill(0);
      board[10] = 1;
      board[11] = 1;
      board[12] = 1;
      
      // 2. Generate salt
      const salt = generateSecureSalt();
      
      // 3. Compute commitment
      const commitment = await hashBoard(board, salt);
      
      // 4. Generate proof for hit
      const hitProof = await generateHitMissProof({
        board,
        salt,
        commitment,
        coordinate: 11,
        result: 1
      });
      
      // 5. Verify hit proof
      const hitValid = await verifyProof(hitProof.proof, hitProof.publicInputs);
      expect(hitValid).toBe(true);
      
      // 6. Generate proof for miss
      const missProof = await generateHitMissProof({
        board,
        salt,
        commitment,
        coordinate: 50,
        result: 0
      });
      
      // 7. Verify miss proof
      const missValid = await verifyProof(missProof.proof, missProof.publicInputs);
      expect(missValid).toBe(true);
    }, 30000);
  });
});

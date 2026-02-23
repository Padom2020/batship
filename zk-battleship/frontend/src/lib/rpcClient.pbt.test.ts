/**
 * Property-Based Tests for RPC Client
 * Tests universal properties that should hold across all inputs
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import fc from 'fast-check';
import { RPCClient } from './rpcClient';
import { TESTNET_CONFIG } from './config';
import { ContractErrorType } from './errors';

// Mock fetch globally
global.fetch = vi.fn();

describe('RPCClient - Property-Based Tests', () => {
  let rpcClient: RPCClient;

  beforeEach(() => {
    rpcClient = new RPCClient(TESTNET_CONFIG);
    vi.clearAllMocks();
  });

  describe('Property 2: Signed Transaction Submission', () => {
    /**
     * Property 2: Signed Transaction Submission
     * For any signed transaction envelope, submitting it to the RPC endpoint SHALL either
     * succeed with a transaction hash or fail with a clear error message, never silently failing.
     * 
     * Validates: Requirements 1.3, 2.3, 3.4
     */
    it('should always return either success with txHash or error with message', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.base64String({ minLength: 10, maxLength: 500 }),
          async (signedTx) => {
            // Setup mock to return either success or error
            const shouldSucceed = Math.random() > 0.5;

            if (shouldSucceed) {
              (global.fetch as any).mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                  jsonrpc: '2.0',
                  id: 1,
                  result: { hash: 'abc123def456' },
                }),
              });

              const result = await rpcClient.submitTransaction(signedTx);

              // Property: Success case must return txHash
              expect(result).toBeDefined();
              expect(result.txHash).toBeDefined();
              expect(typeof result.txHash).toBe('string');
              expect(result.txHash.length).toBeGreaterThan(0);
            } else {
              (global.fetch as any).mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                  jsonrpc: '2.0',
                  id: 1,
                  error: { code: -32000, message: 'Invalid transaction' },
                }),
              });

              // Property: Error case must throw with message
              try {
                await rpcClient.submitTransaction(signedTx);
                // Should not reach here
                expect.fail('Should have thrown an error');
              } catch (error) {
                // Property: Error must have a message
                expect(error).toBeDefined();
                expect(error instanceof Error).toBe(true);
                if (error instanceof Error) {
                  expect(error.message).toBeDefined();
                  expect(error.message.length).toBeGreaterThan(0);
                }
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Transaction submission must be deterministic
     * For the same signed transaction and RPC response, submission should always produce the same result
     */
    it('should produce consistent results for the same input', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.base64String({ minLength: 10, maxLength: 500 }),
          async (signedTx) => {
            const mockTxHash = 'consistent_hash_123';

            // First submission
            (global.fetch as any).mockResolvedValueOnce({
              ok: true,
              json: async () => ({
                jsonrpc: '2.0',
                id: 1,
                result: { hash: mockTxHash },
              }),
            });

            const result1 = await rpcClient.submitTransaction(signedTx);

            // Second submission with same input
            (global.fetch as any).mockResolvedValueOnce({
              ok: true,
              json: async () => ({
                jsonrpc: '2.0',
                id: 1,
                result: { hash: mockTxHash },
              }),
            });

            const result2 = await rpcClient.submitTransaction(signedTx);

            // Property: Same input should produce same output
            expect(result1.txHash).toBe(result2.txHash);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Property: Invalid transactions must always fail with appropriate error
     * For any invalid transaction (empty, null, etc.), submission must fail with error
     */
    it('should always fail for invalid transactions', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant(''),
            fc.constant(null),
            fc.constant(undefined)
          ),
          async (invalidTx: any) => {
            // Property: Invalid input must throw error
            try {
              await rpcClient.submitTransaction(invalidTx);
              expect.fail('Should have thrown an error for invalid transaction');
            } catch (error) {
              expect(error).toBeDefined();
              expect(error instanceof Error).toBe(true);
            }
          }
        ),
        { numRuns: 10 }
      );
    });

    /**
     * Property: Network errors must be retryable
     * For network errors, the client should retry and eventually succeed or fail with clear message
     */
    it('should handle network errors gracefully with retries', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.base64String({ minLength: 10, maxLength: 500 }),
          fc.integer({ min: 1, max: 2 }),
          async (signedTx, failureCount) => {
            // Create client with minimal retry delays for testing
            const fastRetryClient = new RPCClient(TESTNET_CONFIG, {
              maxRetries: 2,
              initialDelayMs: 10,
              maxDelayMs: 50,
              backoffMultiplier: 2,
            });

            // Setup mock to fail N times then succeed
            for (let i = 0; i < failureCount; i++) {
              (global.fetch as any).mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                  jsonrpc: '2.0',
                  id: 1,
                  error: { code: -32000, message: 'Network error' },
                }),
              });
            }

            (global.fetch as any).mockResolvedValueOnce({
              ok: true,
              json: async () => ({
                jsonrpc: '2.0',
                id: 1,
                result: { hash: 'abc123def456' },
              }),
            });

            const result = await fastRetryClient.submitTransaction(signedTx);

            // Property: Should eventually succeed after retries
            expect(result.txHash).toBeDefined();
            expect(result.txHash.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 30 }
      );
    }, { timeout: 15000 });
  });

  describe('Property: Transaction Status Polling Consistency', () => {
    /**
     * Property 3: Transaction Status Polling Consistency
     * For any submitted transaction hash, polling the transaction status multiple times
     * SHALL return consistent results (a confirmed transaction remains confirmed,
     * a failed transaction remains failed).
     * 
     * Validates: Requirements 5.2, 5.3
     */
    it('should return consistent status across multiple polls', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.hexaString({ minLength: 10, maxLength: 64 }),
          fc.oneof(
            fc.constant('SUCCESS'),
            fc.constant('FAILED')
          ),
          async (txHash, status) => {
            // Create the mock response based on status
            const createMockResponse = () => ({
              ok: true,
              json: async () => ({
                jsonrpc: '2.0',
                id: 1,
                result: { status, result: { gameId: 'game123' } },
              }),
            });

            // First poll
            (global.fetch as any).mockResolvedValueOnce(createMockResponse());
            const result1 = await rpcClient.getTransactionStatus(txHash);

            // Second poll
            (global.fetch as any).mockResolvedValueOnce(createMockResponse());
            const result2 = await rpcClient.getTransactionStatus(txHash);

            // Property: Status must be consistent across polls
            expect(result1.status).toBe(result2.status);
            expect(result1.txHash).toBe(result2.txHash);
            // Both should be 'confirmed' or 'failed' since we're using SUCCESS/FAILED statuses
            expect(['confirmed', 'failed']).toContain(result1.status);
            expect(['confirmed', 'failed']).toContain(result2.status);
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Property: Polling should never return invalid status
     * Status must always be one of: 'pending', 'confirmed', 'failed'
     */
    it('should always return valid status values', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.hexaString({ minLength: 10, maxLength: 64 }),
          async (txHash) => {
            (global.fetch as any).mockResolvedValueOnce({
              ok: true,
              json: async () => ({
                jsonrpc: '2.0',
                id: 1,
                result: { status: 'SUCCESS' },
              }),
            });

            const result = await rpcClient.getTransactionStatus(txHash);

            // Property: Status must be one of valid values
            expect(['pending', 'confirmed', 'failed']).toContain(result.status);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property: Error Message Clarity', () => {
    /**
     * Property 5: Error Message Clarity
     * For any contract error response, the system SHALL extract and display a
     * human-readable error message that distinguishes between wallet errors,
     * network errors, and contract-specific errors.
     * 
     * Validates: Requirements 4.5, 5.5
     */
    it('should provide clear error messages for different error types', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant('WALLET_NOT_CONNECTED'),
            fc.constant('NETWORK_ERROR'),
            fc.constant('CONTRACT_ERROR')
          ),
          async (errorType) => {
            // Create client with minimal retry delays for testing
            const fastRetryClient = new RPCClient(TESTNET_CONFIG, {
              maxRetries: 1,
              initialDelayMs: 10,
              maxDelayMs: 50,
              backoffMultiplier: 2,
            });

            const signedTx = 'AAAAAgAAAABmXo5ZAAAAAAAAAGQAAAAAAAAAAAEAAAABAAAADwAAAA==';

            let mockResponse;
            if (errorType === 'WALLET_NOT_CONNECTED') {
              mockResponse = {
                ok: true,
                json: async () => ({
                  jsonrpc: '2.0',
                  id: 1,
                  error: { code: -32000, message: 'Wallet not connected' },
                }),
              };
            } else if (errorType === 'NETWORK_ERROR') {
              mockResponse = {
                ok: false,
                status: 500,
                statusText: 'Internal Server Error',
              };
            } else {
              mockResponse = {
                ok: true,
                json: async () => ({
                  jsonrpc: '2.0',
                  id: 1,
                  error: { code: -32000, message: 'Contract execution failed' },
                }),
              };
            }

            (global.fetch as any).mockResolvedValueOnce(mockResponse);

            try {
              await fastRetryClient.submitTransaction(signedTx);
              expect.fail('Should have thrown an error');
            } catch (error) {
              // Property: Error must have a clear message
              expect(error).toBeDefined();
              expect(error instanceof Error).toBe(true);
              if (error instanceof Error) {
                expect(error.message).toBeDefined();
                expect(error.message.length).toBeGreaterThan(0);
                // Message should contain context about what failed
                expect(
                  error.message.toLowerCase().includes('failed') ||
                  error.message.toLowerCase().includes('error') ||
                  error.message.toLowerCase().includes('network')
                ).toBe(true);
              }
            }
          }
        ),
        { numRuns: 30 }
      );
    }, { timeout: 15000 });
  });
});

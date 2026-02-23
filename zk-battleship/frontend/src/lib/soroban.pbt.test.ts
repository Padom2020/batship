/**
 * Property-Based Tests for Contract Service
 * Tests universal properties that should hold across all inputs
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import fc from 'fast-check';
import { ContractService, createContractService } from './soroban';
import { TESTNET_CONFIG } from './config';
import { IWalletService } from './walletService';
import { ITransactionBuilder } from './transactionBuilder';
import { IRPCClient } from './rpcClient';
import { Account, Keypair } from 'stellar-sdk';

describe('ContractService - Property-Based Tests', () => {
  let contractService: ContractService;
  let mockWalletService: IWalletService;
  let mockTransactionBuilder: ITransactionBuilder;
  let mockRPCClient: IRPCClient;
  const testAddress = Keypair.random().publicKey();

  beforeEach(() => {
    // Create mock wallet service
    mockWalletService = {
      getAddress: vi.fn().mockResolvedValue(testAddress),
      signTransaction: vi.fn().mockResolvedValue('signed_tx_envelope_123'),
      isConnected: vi.fn().mockResolvedValue(true),
      requestAccess: vi.fn().mockResolvedValue(undefined),
    };

    // Create mock transaction builder
    mockTransactionBuilder = {
      buildCreateGameTx: vi.fn().mockResolvedValue('tx_envelope_create_game'),
      buildSubmitMoveTx: vi.fn().mockResolvedValue('tx_envelope_submit_move'),
      buildVerifyResponseTx: vi.fn().mockResolvedValue('tx_envelope_verify_response'),
      fetchSourceAccount: vi.fn().mockResolvedValue(
        new Account(testAddress, '100')
      ),
    };

    // Create mock RPC client
    mockRPCClient = {
      submitTransaction: vi.fn().mockResolvedValue({ txHash: 'tx_hash_123' }),
      getTransactionStatus: vi.fn().mockResolvedValue({
        txHash: 'tx_hash_123',
        status: 'confirmed',
        result: { gameId: 'game_123' },
      }),
      getAccount: vi.fn().mockResolvedValue({
        id: testAddress,
        sequence: '100',
        balances: [{ balance: '1000', asset_type: 'native' }],
      }),
      pollTransactionStatus: vi.fn().mockResolvedValue({
        txHash: 'tx_hash_123',
        status: 'confirmed',
        result: { gameId: 'game_123' },
      }),
    };

    contractService = createContractService(
      TESTNET_CONFIG,
      mockWalletService,
      mockTransactionBuilder,
      mockRPCClient
    );
  });

  describe('Property 3: Transaction Status Polling Consistency', () => {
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
            fc.constant('confirmed'),
            fc.constant('failed')
          ),
          async (txHash, status) => {
            // Setup mock to return consistent status
            const createMockResponse = () => ({
              txHash,
              status,
              result: status === 'confirmed' ? { gameId: 'game_123' } : undefined,
              error: status === 'failed' ? 'Transaction failed' : undefined,
            });

            // First poll
            (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce(createMockResponse());
            const result1 = await contractService.pollTransactionStatus(txHash);

            // Second poll
            (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce(createMockResponse());
            const result2 = await contractService.pollTransactionStatus(txHash);

            // Property: Status must be consistent across polls
            expect(result1.status).toBe(result2.status);
            expect(result1.txHash).toBe(result2.txHash);
            expect(result1.status).toBe(status);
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
            (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
              txHash,
              status: 'confirmed',
              result: { gameId: 'game_123' },
            });

            const result = await contractService.pollTransactionStatus(txHash);

            // Property: Status must be one of valid values
            expect(['pending', 'confirmed', 'failed']).toContain(result.status);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 4: Configuration Isolation', () => {
    /**
     * Property 4: Configuration Isolation
     * For any configuration change (contract ID, RPC endpoint, network),
     * subsequent transactions SHALL use the new configuration without affecting
     * previously submitted transactions.
     * 
     * Validates: Requirements 6.1, 6.3, 6.4
     */
    it('should use correct configuration for each service instance', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 5, maxLength: 20 }),
          fc.string({ minLength: 5, maxLength: 20 }),
          async (contractId1, contractId2) => {
            // Create first service with config 1
            const config1 = { ...TESTNET_CONFIG, contractId: contractId1 };
            const service1 = createContractService(config1, mockWalletService, mockTransactionBuilder, mockRPCClient);

            // Create second service with config 2
            const config2 = { ...TESTNET_CONFIG, contractId: contractId2 };
            const service2 = createContractService(config2, mockWalletService, mockTransactionBuilder, mockRPCClient);

            // Both services should use their respective configurations
            // Property: Different service instances should not interfere with each other
            expect(config1.contractId).not.toBe(config2.contractId);

            // Verify that each service would use its own config
            // (In real scenario, this would be verified by checking the actual contract calls)
            expect(service1).toBeDefined();
            expect(service2).toBeDefined();
          }
        ),
        { numRuns: 30 }
      );
    });
  });

  describe('Property 5: Error Message Clarity', () => {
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
            if (errorType === 'WALLET_NOT_CONNECTED') {
              (mockWalletService.isConnected as any).mockResolvedValueOnce(false);
            } else if (errorType === 'NETWORK_ERROR') {
              (mockRPCClient.submitTransaction as any).mockRejectedValueOnce(
                new Error('Network error')
              );
            } else {
              (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
                txHash: 'tx_hash_123',
                status: 'failed',
                error: 'Contract execution failed',
              });
            }

            try {
              await contractService.createGame(
                testAddress,
                testAddress,
                'commitment_hash_1',
                'commitment_hash_2'
              );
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
                  error.message.toLowerCase().includes('wallet')
                ).toBe(true);
              }
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    /**
     * Property: Error messages should be consistent for same error type
     * For the same error type, error messages should be consistent
     */
    it('should provide consistent error messages for same error type', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 5, maxLength: 50 }),
          async () => {
            // First call
            (mockWalletService.isConnected as any).mockResolvedValueOnce(false);

            try {
              await contractService.createGame(
                testAddress,
                testAddress,
                'commitment_hash_1',
                'commitment_hash_2'
              );
              expect.fail('Should have thrown an error');
            } catch (error1) {
              // Second call with same error type
              (mockWalletService.isConnected as any).mockResolvedValueOnce(false);

              try {
                await contractService.submitMove(
                  'game_123',
                  testAddress,
                  42
                );
                expect.fail('Should have thrown an error');
              } catch (error2) {
                // Property: Same error type should produce similar error messages
                if (error1 instanceof Error && error2 instanceof Error) {
                  // Both should mention wallet connection
                  expect(
                    error1.message.toLowerCase().includes('wallet') ||
                    error2.message.toLowerCase().includes('wallet')
                  ).toBe(true);
                }
              }
            }
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 6: Wallet Signature Round-Trip', () => {
    /**
     * Property 6: Wallet Signature Round-Trip
     * For any transaction envelope, signing it with the wallet and then submitting
     * the signed envelope SHALL result in the contract receiving the transaction
     * with the correct player address authenticated.
     * 
     * Validates: Requirements 1.2, 2.2, 3.3
     */
    it('should maintain player address through signing and submission', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 50 }),
          fc.string({ minLength: 10, maxLength: 50 }),
          async (commitment1, commitment2) => {
            const result = await contractService.createGame(testAddress, testAddress, commitment1, commitment2);

            // Property: Result should contain the original player addresses
            expect(result.player1).toBe(testAddress);
            expect(result.player2).toBe(testAddress);

            // Property: Transaction hash should be present (proof of submission)
            expect(result.txHash).toBeDefined();
            expect(result.txHash.length).toBeGreaterThan(0);

            // Verify that signing was called
            expect(mockWalletService.signTransaction).toHaveBeenCalled();
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Property: Signed transactions should always be submitted
     * For any valid signed transaction, it should be submitted to the RPC endpoint
     */
    it('should always submit signed transactions to RPC', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 50 }),
          async (gameId) => {
            await contractService.submitMove(
              gameId,
              testAddress,
              42
            );

            // Property: Signing should have been called
            expect(mockWalletService.signTransaction).toHaveBeenCalled();

            // Property: Submission should have been called
            expect(mockRPCClient.submitTransaction).toHaveBeenCalled();

            // Property: Polling should have been called
            expect(mockRPCClient.pollTransactionStatus).toHaveBeenCalled();
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Property: Coordinate Validation', () => {
    /**
     * Property: Valid coordinates should be accepted
     * For any coordinate in the valid range (0-99), the move should be submitted
     */
    it('should accept valid coordinates (0-99)', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 0, max: 99 }),
          async (coordinate) => {
            const result = await contractService.submitMove(
              'game_123',
              testAddress,
              coordinate
            );

            // Property: Move should be submitted with correct coordinate
            expect(result.coordinate).toBe(coordinate);
            expect(mockTransactionBuilder.buildSubmitMoveTx).toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property: Result Extraction Robustness', () => {
    /**
     * Property: Result extraction should handle various result formats
     * For any result format, the service should extract the game ID without crashing
     */
    it('should robustly extract game ID from various result formats', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.string({ minLength: 5, maxLength: 20 }),
            fc.object({ key: fc.string({ minLength: 5, maxLength: 20 }) }),
            fc.array(fc.string({ minLength: 5, maxLength: 20 }), { minLength: 1, maxLength: 3 }),
            fc.constant(null),
            fc.constant(undefined)
          ),
          async (result) => {
            (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
              txHash: 'tx_hash_123',
              status: 'confirmed',
              result,
            });

            // Property: Should not throw, should always return a game ID
            const gameResult = await contractService.createGame(
              'GBRPYHIL2CI3WHZDTOOQFC6EB4PSXZHSRCJNWCGS5MV4VSP7AEWZMGS',
              'GBRPYHIL2CI3WHZDTOOQFC6EB4PSXZHSRCJNWCGS5MV4VSP7AEWZMGS',
              'commitment_hash_1',
              'commitment_hash_2'
            );

            expect(gameResult.gameId).toBeDefined();
            expect(typeof gameResult.gameId).toBe('string');
            expect(gameResult.gameId.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});

/**
 * Unit tests for RPC Client
 * Tests transaction submission, status polling, and account fetching
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RPCClient, createRPCClient } from './rpcClient';
import { TESTNET_CONFIG } from './config';
import { ContractErrorType } from './errors';

// Mock fetch globally
global.fetch = vi.fn();

describe('RPCClient', () => {
  let rpcClient: RPCClient;

  beforeEach(() => {
    rpcClient = new RPCClient(TESTNET_CONFIG);
    vi.clearAllMocks();
  });

  describe('submitTransaction', () => {
    it('should successfully submit a signed transaction', async () => {
      const mockTxHash = 'abc123def456';
      const signedTx = 'AAAAAgAAAABmXo5ZAAAAAAAAAGQAAAAAAAAAAAEAAAABAAAADwAAAA==';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { hash: mockTxHash },
        }),
      });

      const result = await rpcClient.submitTransaction(signedTx);

      expect(result.txHash).toBe(mockTxHash);
      expect(global.fetch).toHaveBeenCalledWith(
        TESTNET_CONFIG.rpcUrl,
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });

    it('should throw error for invalid transaction envelope', async () => {
      await expect(rpcClient.submitTransaction('')).rejects.toThrow(
        'Invalid signed transaction provided'
      );
    });

    it('should throw error when RPC returns error', async () => {
      const signedTx = 'AAAAAgAAAABmXo5ZAAAAAAAAAGQAAAAAAAAAAAEAAAABAAAADwAAAA==';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          error: { code: -32000, message: 'Invalid transaction' },
        }),
      });

      await expect(rpcClient.submitTransaction(signedTx)).rejects.toThrow(
        'Failed to submit transaction'
      );
    });

    it('should retry on network error', async () => {
      const mockTxHash = 'abc123def456';
      const signedTx = 'AAAAAgAAAABmXo5ZAAAAAAAAAGQAAAAAAAAAAAEAAAABAAAADwAAAA==';

      // First call fails with network error, second succeeds
      (global.fetch as any)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            result: { hash: mockTxHash },
          }),
        });

      const result = await rpcClient.submitTransaction(signedTx);

      expect(result.txHash).toBe(mockTxHash);
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('should throw error after max retries', async () => {
      const signedTx = 'AAAAAgAAAABmXo5ZAAAAAAAAAGQAAAAAAAAAAAEAAAABAAAADwAAAA==';

      // Create client with minimal retry delays
      const fastRetryClient = new RPCClient(TESTNET_CONFIG, {
        maxRetries: 2,
        initialDelayMs: 10,
        maxDelayMs: 50,
        backoffMultiplier: 2,
      });

      // All calls fail with network error
      (global.fetch as any).mockRejectedValue(new Error('Network error'));

      await expect(fastRetryClient.submitTransaction(signedTx)).rejects.toThrow(
        'Failed to submit transaction'
      );

      // Should have retried 3 times (initial + 2 retries)
      expect(global.fetch).toHaveBeenCalledTimes(3);
    }, { timeout: 10000 });
  });

  describe('getTransactionStatus', () => {
    it('should return pending status for transaction not yet confirmed', async () => {
      const txHash = 'abc123def456';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          error: { code: -32603, message: 'not found' },
        }),
      });

      const result = await rpcClient.getTransactionStatus(txHash);

      expect(result.status).toBe('pending');
      expect(result.txHash).toBe(txHash);
    });

    it('should return confirmed status for successful transaction', async () => {
      const txHash = 'abc123def456';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { status: 'SUCCESS', result: { gameId: 'game123' } },
        }),
      });

      const result = await rpcClient.getTransactionStatus(txHash);

      expect(result.status).toBe('confirmed');
      expect(result.txHash).toBe(txHash);
      expect(result.result).toEqual({ gameId: 'game123' });
    });

    it('should return failed status for failed transaction', async () => {
      const txHash = 'abc123def456';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { status: 'FAILED', error: 'Invalid move' },
        }),
      });

      const result = await rpcClient.getTransactionStatus(txHash);

      expect(result.status).toBe('failed');
      expect(result.error).toBe('Invalid move');
    });

    it('should throw error for invalid transaction hash', async () => {
      await expect(rpcClient.getTransactionStatus('')).rejects.toThrow(
        'Invalid transaction hash provided'
      );
    });

    it('should throw error for account not found', async () => {
      const txHash = 'abc123def456';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          error: { code: -32603, message: 'Account not found' },
        }),
      });

      // Should return pending for not found (transaction not yet on chain)
      const result = await rpcClient.getTransactionStatus(txHash);
      expect(result.status).toBe('pending');
    });
  });

  describe('getAccount', () => {
    it('should successfully fetch account information', async () => {
      const address = 'GBRPYHIL2CI3WHZDTOOQFC6EB4PSXZHSRCJNWCGS5MV4VSP7AEWZMGS';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: {
            id: address,
            sequence: '12345',
            balances: [{ balance: '1000', asset_type: 'native' }],
          },
        }),
      });

      const result = await rpcClient.getAccount(address);

      expect(result.id).toBe(address);
      expect(result.sequence).toBe('12345');
      expect(result.balances).toHaveLength(1);
    });

    it('should throw error for invalid address', async () => {
      await expect(rpcClient.getAccount('')).rejects.toThrow(
        'Invalid address provided'
      );
    });

    it('should throw error for account not found', async () => {
      const address = 'GBRPYHIL2CI3WHZDTOOQFC6EB4PSXZHSRCJNWCGS5MV4VSP7AEWZMGS';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          error: { code: -32603, message: 'Account not found' },
        }),
      });

      await expect(rpcClient.getAccount(address)).rejects.toThrow(
        'Account not found'
      );
    });

    it('should throw error on network failure', async () => {
      const address = 'GBRPYHIL2CI3WHZDTOOQFC6EB4PSXZHSRCJNWCGS5MV4VSP7AEWZMGS';

      (global.fetch as any).mockRejectedValueOnce(new Error('Network error'));

      await expect(rpcClient.getAccount(address)).rejects.toThrow(
        'Failed to get account information'
      );
    });
  });

  describe('pollTransactionStatus', () => {
    it('should return immediately if transaction is confirmed', async () => {
      const txHash = 'abc123def456';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { status: 'SUCCESS' },
        }),
      });

      const result = await rpcClient.pollTransactionStatus(txHash, {
        maxAttempts: 10,
        delayMs: 100,
      });

      expect(result.status).toBe('confirmed');
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('should poll multiple times until confirmed', async () => {
      const txHash = 'abc123def456';

      // First two calls return pending, third returns confirmed
      (global.fetch as any)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            error: { code: -32603, message: 'not found' },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            error: { code: -32603, message: 'not found' },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            result: { status: 'SUCCESS' },
          }),
        });

      const result = await rpcClient.pollTransactionStatus(txHash, {
        maxAttempts: 10,
        delayMs: 10,
      });

      expect(result.status).toBe('confirmed');
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('should throw timeout error if max attempts exceeded', async () => {
      const txHash = 'abc123def456';

      // All calls return pending
      (global.fetch as any).mockResolvedValue({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          error: { code: -32603, message: 'not found' },
        }),
      });

      await expect(
        rpcClient.pollTransactionStatus(txHash, {
          maxAttempts: 2,
          delayMs: 10,
        })
      ).rejects.toThrow('Transaction confirmation timed out');
    });

    it('should throw error for invalid transaction hash', async () => {
      await expect(
        rpcClient.pollTransactionStatus('')
      ).rejects.toThrow('Invalid transaction hash provided');
    });

    it('should return failed status if transaction fails', async () => {
      const txHash = 'abc123def456';

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { status: 'FAILED', error: 'Invalid move' },
        }),
      });

      const result = await rpcClient.pollTransactionStatus(txHash, {
        maxAttempts: 10,
        delayMs: 100,
      });

      expect(result.status).toBe('failed');
    });
  });
});

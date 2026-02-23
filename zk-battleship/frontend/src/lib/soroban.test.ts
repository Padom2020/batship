/**
 * Unit tests for Contract Service
 * Tests game creation, move submission, and proof verification flows
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ContractService, createContractService } from './soroban';
import { TESTNET_CONFIG } from './config';
import { ContractError, ContractErrorType } from './errors';
import { IWalletService } from './walletService';
import { ITransactionBuilder } from './transactionBuilder';
import { IRPCClient } from './rpcClient';
import { Account, Keypair } from 'stellar-sdk';

describe('ContractService', () => {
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

  describe('createGame', () => {
    it('should successfully create a game', async () => {
      const result = await contractService.createGame(
        testAddress,
        testAddress,
        'commitment_hash_1',
        'commitment_hash_2'
      );

      expect(result).toBeDefined();
      expect(result.gameId).toBeDefined();
      expect(result.txHash).toBe('tx_hash_123');
      expect(result.player1).toBe(testAddress);
      expect(result.player2).toBe(testAddress);
      expect(result.timestamp).toBeDefined();

      // Verify the flow was executed correctly
      expect(mockWalletService.isConnected).toHaveBeenCalled();
      expect(mockWalletService.getAddress).toHaveBeenCalled();
      expect(mockTransactionBuilder.fetchSourceAccount).toHaveBeenCalled();
      expect(mockTransactionBuilder.buildCreateGameTx).toHaveBeenCalled();
      expect(mockWalletService.signTransaction).toHaveBeenCalled();
      expect(mockRPCClient.submitTransaction).toHaveBeenCalled();
      expect(mockRPCClient.pollTransactionStatus).toHaveBeenCalled();
    });

    it('should throw error if wallet is not connected', async () => {
      (mockWalletService.isConnected as any).mockResolvedValueOnce(false);

      await expect(
        contractService.createGame(
          testAddress,
          testAddress,
          'commitment_hash_1',
          'commitment_hash_2'
        )
      ).rejects.toThrow('Wallet is not connected');
    });

    it('should throw error if transaction building fails', async () => {
      (mockTransactionBuilder.buildCreateGameTx as any).mockRejectedValueOnce(
        new Error('Invalid parameters')
      );

      await expect(
        contractService.createGame(
          testAddress,
          testAddress,
          'commitment_hash_1',
          'commitment_hash_2'
        )
      ).rejects.toThrow('Failed to create game');
    });

    it('should throw error if transaction signing fails', async () => {
      (mockWalletService.signTransaction as any).mockRejectedValueOnce(
        new Error('User denied signing')
      );

      await expect(
        contractService.createGame(
          testAddress,
          testAddress,
          'commitment_hash_1',
          'commitment_hash_2'
        )
      ).rejects.toThrow('Failed to create game');
    });

    it('should throw error if transaction submission fails', async () => {
      (mockRPCClient.submitTransaction as any).mockRejectedValueOnce(
        new Error('Network error')
      );

      await expect(
        contractService.createGame(
          testAddress,
          testAddress,
          'commitment_hash_1',
          'commitment_hash_2'
        )
      ).rejects.toThrow('Failed to create game');
    });

    it('should throw error if transaction confirmation fails', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'failed',
        error: 'Invalid commitment',
      });

      await expect(
        contractService.createGame(
          testAddress,
          testAddress,
          'commitment_hash_1',
          'commitment_hash_2'
        )
      ).rejects.toThrow('Transaction failed');
    });
  });

  describe('submitMove', () => {
    it('should successfully submit a move', async () => {
      const result = await contractService.submitMove(
        'game_123',
        testAddress,
        42
      );

      expect(result).toBeDefined();
      expect(result.moveId).toBeDefined();
      expect(result.txHash).toBe('tx_hash_123');
      expect(result.coordinate).toBe(42);
      expect(result.timestamp).toBeDefined();

      // Verify the flow was executed correctly
      expect(mockWalletService.isConnected).toHaveBeenCalled();
      expect(mockWalletService.getAddress).toHaveBeenCalled();
      expect(mockTransactionBuilder.fetchSourceAccount).toHaveBeenCalled();
      expect(mockTransactionBuilder.buildSubmitMoveTx).toHaveBeenCalled();
      expect(mockWalletService.signTransaction).toHaveBeenCalled();
      expect(mockRPCClient.submitTransaction).toHaveBeenCalled();
      expect(mockRPCClient.pollTransactionStatus).toHaveBeenCalled();
    });

    it('should throw error if wallet is not connected', async () => {
      (mockWalletService.isConnected as any).mockResolvedValueOnce(false);

      await expect(
        contractService.submitMove(
          'game_123',
          testAddress,
          42
        )
      ).rejects.toThrow('Wallet is not connected');
    });

    it('should throw error if transaction building fails', async () => {
      (mockTransactionBuilder.buildSubmitMoveTx as any).mockRejectedValueOnce(
        new Error('Invalid coordinate')
      );

      await expect(
        contractService.submitMove(
          'game_123',
          testAddress,
          42
        )
      ).rejects.toThrow('Failed to submit move');
    });

    it('should throw error if transaction confirmation fails', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'failed',
        error: 'Invalid move',
      });

      await expect(
        contractService.submitMove(
          'game_123',
          testAddress,
          42
        )
      ).rejects.toThrow('Transaction failed');
    });
  });

  describe('verifyResponse', () => {
    it('should successfully verify a response', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'confirmed',
        result: true,
      });

      const result = await contractService.verifyResponse(
        'game_123',
        testAddress,
        42,
        1,
        'proof_string_123'
      );

      expect(result).toBeDefined();
      expect(result.verified).toBe(true);
      expect(result.txHash).toBe('tx_hash_123');
      expect(result.coordinate).toBe(42);
      expect(result.result).toBe(1);
      expect(result.timestamp).toBeDefined();

      // Verify the flow was executed correctly
      expect(mockWalletService.isConnected).toHaveBeenCalled();
      expect(mockWalletService.getAddress).toHaveBeenCalled();
      expect(mockTransactionBuilder.fetchSourceAccount).toHaveBeenCalled();
      expect(mockTransactionBuilder.buildVerifyResponseTx).toHaveBeenCalled();
      expect(mockWalletService.signTransaction).toHaveBeenCalled();
      expect(mockRPCClient.submitTransaction).toHaveBeenCalled();
      expect(mockRPCClient.pollTransactionStatus).toHaveBeenCalled();
    });

    it('should throw error if wallet is not connected', async () => {
      (mockWalletService.isConnected as any).mockResolvedValueOnce(false);

      await expect(
        contractService.verifyResponse(
          'game_123',
          testAddress,
          42,
          1,
          'proof_string_123'
        )
      ).rejects.toThrow('Wallet is not connected');
    });

    it('should throw error if proof verification fails', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'failed',
        error: 'Invalid proof',
      });

      await expect(
        contractService.verifyResponse(
          'game_123',
          testAddress,
          42,
          1,
          'proof_string_123'
        )
      ).rejects.toThrow('Proof verification failed');
    });

    it('should handle proof verification result correctly', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'confirmed',
        result: false,
      });

      const result = await contractService.verifyResponse(
        'game_123',
        testAddress,
        42,
        0,
        'proof_string_123'
      );

      expect(result.verified).toBe(false);
    });
  });

  describe('pollTransactionStatus', () => {
    it('should successfully poll transaction status', async () => {
      const result = await contractService.pollTransactionStatus('tx_hash_123');

      expect(result).toBeDefined();
      expect(result.txHash).toBe('tx_hash_123');
      expect(result.status).toBe('confirmed');
      expect(mockRPCClient.pollTransactionStatus).toHaveBeenCalledWith('tx_hash_123', undefined);
    });

    it('should pass polling options to RPC client', async () => {
      const options = { maxAttempts: 30, delayMs: 500 };
      await contractService.pollTransactionStatus('tx_hash_123', options);

      expect(mockRPCClient.pollTransactionStatus).toHaveBeenCalledWith('tx_hash_123', options);
    });

    it('should throw error if polling fails', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockRejectedValueOnce(
        new Error('Timeout')
      );

      await expect(
        contractService.pollTransactionStatus('tx_hash_123')
      ).rejects.toThrow('Failed to poll transaction status');
    });
  });

  describe('Error handling', () => {
    it('should wrap non-ContractError exceptions', async () => {
      (mockWalletService.getAddress as any).mockRejectedValueOnce(
        new Error('Unexpected error')
      );

      await expect(
        contractService.createGame(
          testAddress,
          testAddress,
          'commitment_hash_1',
          'commitment_hash_2'
        )
      ).rejects.toThrow('Failed to create game');
    });

    it('should preserve ContractError when thrown', async () => {
      const contractError = new ContractError(
        ContractErrorType.WALLET_NOT_CONNECTED,
        'Wallet not connected'
      );
      (mockWalletService.isConnected as any).mockRejectedValueOnce(contractError);

      await expect(
        contractService.createGame(
          testAddress,
          testAddress,
          'commitment_hash_1',
          'commitment_hash_2'
        )
      ).rejects.toThrow('Wallet not connected');
    });
  });

  describe('Result extraction', () => {
    it('should extract game ID from string result', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'confirmed',
        result: 'game_id_from_contract',
      });

      const result = await contractService.createGame(
        testAddress,
        testAddress,
        'commitment_hash_1',
        'commitment_hash_2'
      );

      expect(result.gameId).toBe('game_id_from_contract');
    });

    it('should extract game ID from object result', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'confirmed',
        result: { gameId: 'game_id_from_object' },
      });

      const result = await contractService.createGame(
        testAddress,
        testAddress,
        'commitment_hash_1',
        'commitment_hash_2'
      );

      expect(result.gameId).toBe('game_id_from_object');
    });

    it('should extract game ID from array result', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'confirmed',
        result: ['game_id_from_array'],
      });

      const result = await contractService.createGame(
        testAddress,
        testAddress,
        'commitment_hash_1',
        'commitment_hash_2'
      );

      expect(result.gameId).toBe('game_id_from_array');
    });

    it('should generate fallback game ID if result is empty', async () => {
      (mockRPCClient.pollTransactionStatus as any).mockResolvedValueOnce({
        txHash: 'tx_hash_123',
        status: 'confirmed',
        result: null,
      });

      const result = await contractService.createGame(
        testAddress,
        testAddress,
        'commitment_hash_1',
        'commitment_hash_2'
      );

      expect(result.gameId).toBeDefined();
      expect(result.gameId.startsWith('game_')).toBe(true);
    });
  });
});

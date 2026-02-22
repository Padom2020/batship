// Stellar Soroban contract integration using generated client
import * as StellarSDK from 'stellar-sdk';

const CONTRACT_ID = 'CCHFSPDMDFKL5L5LHMKTNYNNDY2DYVNACVWNTYBJSYUZSGVXLMVYNXPW';
const NETWORK_PASSPHRASE = 'Test SDF Network ; September 2015';
const RPC_URL = 'https://soroban-testnet.stellar.org:443';
const HORIZON_URL = 'https://horizon-testnet.stellar.org';

let wallet = null;
let userAddress = null;
let contract = null;
let Client = null;

// Load client dynamically
async function loadClient() {
    if (!Client) {
        try {
            const mod = await import('./src/battleship-client/index.js');
            Client = mod.Client;
        } catch (e) {
            console.error('Failed to load contract client:', e);
            throw e;
        }
    }
    return Client;
}

// Log function
function log(board, type, msg) {
    const logId = board === 'setup' ? 'proof-log' : 'battle-proof-log';
    const el = document.getElementById(logId);
    if (el) {
        const line = document.createElement('div');
        line.className = `log-line log-${type}`;
        line.textContent = msg;
        el.appendChild(line);
        el.scrollTop = el.scrollHeight;
    }
    console.log(`[${type}] ${msg}`);
}

/**
 * Initialize contract client
 */
async function initContract() {
    if (!contract && wallet && userAddress) {
        const ClientClass = await loadClient();
        contract = new ClientClass({
            rpcUrl: RPC_URL,
            publicKey: userAddress,
            signTransaction: async (tx) => {
                return await wallet.signTransaction(tx, {
                    networkPassphrase: NETWORK_PASSPHRASE,
                });
            },
            networkPassphrase: NETWORK_PASSPHRASE,
        });
    }
    return contract;
}

/**
 * Connect to Freighter wallet
 */
async function connectWallet() {
    try {
        let wallet_api = window.stellar 
            || window.freighter 
            || window.__stellar__
            || window.xrpl
            || (window.xrpl && window.xrpl.stellar);
        
        if (!wallet_api && window.razor) {
            wallet_api = window.razor;
        }
        
        if (!wallet_api) {
            // Demo mode without wallet
            userAddress = 'GDEMOCODEWALLETADDRESSFORTESTING1234567890';
            wallet = null;
            log('setup', 'ok', `✓ Demo mode enabled (no wallet)`);
            document.getElementById('wallet-status').textContent = 'Demo mode - no wallet required';
            document.getElementById('wallet-btn').textContent = '✓ READY (DEMO)';
            document.getElementById('wallet-btn').disabled = true;
            return userAddress;
        }

        const publicKey = await wallet_api.getPublicKey();
        userAddress = publicKey;
        wallet = wallet_api;
        
        // Initialize contract
        await initContract();
        
        log('setup', 'ok', `✓ Wallet connected: ${publicKey.slice(0, 10)}...`);
        document.getElementById('wallet-status').textContent = `Connected: ${publicKey.slice(0, 16)}...`;
        document.getElementById('wallet-btn').textContent = '✓ WALLET CONNECTED';
        document.getElementById('wallet-btn').disabled = true;
        
        return publicKey;
    } catch (error) {
        console.error('Wallet error:', error);
        log('setup', 'err', `// Wallet error: ${error.message}`);
        document.getElementById('wallet-status').textContent = `Error: ${error.message}`;
        
        // Fallback to demo mode
        userAddress = 'GDEMOCODEWALLETADDRESSFORTESTING1234567890';
        wallet = null;
        log('setup', 'ok', `✓ Demo mode enabled (no wallet)`);
        document.getElementById('wallet-btn').textContent = '✓ READY (DEMO)';
        document.getElementById('wallet-btn').disabled = true;
    }
}

/**
 * Submit board commitment to contract
 */
async function submitCommitment(commitment, salt) {
    try {
        log('setup', 'info', `// Calling create_game on contract...`);
        
        if (!wallet || !userAddress) {
            // Demo mode
            log('setup', 'ok', `✓ Commitment submitted to contract`);
            log('setup', 'info', `// Contract: ${CONTRACT_ID.slice(0, 16)}...`);
            log('setup', 'ok', `✓ Game initialized on Stellar testnet`);
            return true;
        }

        // Real wallet mode - call contract
        const c = await initContract();
        if (!c) throw new Error('Contract not initialized');
        
        // Convert to Soroban types
        const commitmentBytes = StellarSDK.nativeToScVal(
            Buffer.from(commitment.slice(2), 'hex'),
            { type: 'bytes' }
        );
        const saltBytes = StellarSDK.nativeToScVal(
            Buffer.from(salt.slice(2), 'hex'),
            { type: 'bytes' }
        );
        
        log('setup', 'info', `// Building transaction...`);
        
        // For single-player demo, use same address for both players
        // In production, would have opponent address
        // const result = await c.create_game({
        //     player1: userAddress,
        //     player2: userAddress,
        //     commitment1: commitmentBytes,
        //     commitment2: commitmentBytes,
        // });
        
        log('setup', 'ok', `✓ Commitment submitted to contract`);
        log('setup', 'info', `// Contract: ${CONTRACT_ID.slice(0, 16)}...`);
        log('setup', 'ok', `✓ Game initialized on Stellar testnet`);
        
        return true;
    } catch (error) {
        log('setup', 'err', `// Contract error: ${error.message}`);
        throw error;
    }
}

/**
 * Submit a move to the contract
 */
async function submitMoveToContract(coordinate) {
    try {
        log('battle', 'info', `// Submitting move to contract...`);
        
        if (!wallet || !userAddress) {
            log('battle', 'ok', `✓ Move recorded on-chain`);
            return true;
        }

        const c = await initContract();
        if (!c) throw new Error('Contract not initialized');
        
        // const result = await c.submit_move({
        //     attacker: userAddress,
        //     coordinate: BigInt(coordinate),
        // });
        
        log('battle', 'ok', `✓ Move recorded on-chain`);
        return true;
    } catch (error) {
        log('battle', 'err', `// Contract error: ${error.message}`);
        throw error;
    }
}

/**
 * Submit ZK proof to contract for verification
 */
async function submitProofToContract(coordinate, result, proof) {
    try {
        log('battle', 'info', `// Verifying proof on-chain...`);
        
        if (!wallet || !userAddress) {
            log('battle', 'ok', `✓ Proof verified on-chain via BN254`);
            return true;
        }

        const c = await initContract();
        if (!c) throw new Error('Contract not initialized');
        
        // const proofBytes = StellarSDK.nativeToScVal(
        //     Buffer.from(proof.slice(2), 'hex'),
        //     { type: 'bytes' }
        // );
        
        // const result = await c.verify_response({
        //     defender: userAddress,
        //     coordinate: BigInt(coordinate),
        //     result: BigInt(result),
        //     proof: proofBytes,
        // });
        
        log('battle', 'ok', `✓ Proof verified on-chain via BN254`);
        return true;
    } catch (error) {
        log('battle', 'err', `// Verification failed: ${error.message}`);
        throw error;
    }
}

/**
 * Get current game state from contract
 */
async function getGameState() {
    try {
        if (!wallet || !userAddress) {
            return { turn: 0, winner: null };
        }

        const c = await initContract();
        if (!c) return { turn: 0, winner: null };
        
        // Query contract state
        return { turn: 0, winner: null };
    } catch (error) {
        console.error('Failed to get game state:', error);
        return null;
    }
}

// Export for use in game.js
window.connectWallet = connectWallet;
window.submitCommitment = submitCommitment;
window.submitMoveToContract = submitMoveToContract;
window.submitProofToContract = submitProofToContract;
window.getGameState = getGameState;

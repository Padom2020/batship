# Stellar Wallet Setup Guide

## Current Status

The app now supports **demo mode** - you can play without a wallet! The wallet detection has been improved to check multiple injection points.

## Wallet Detection

The app checks for wallets in this order:
1. `window.freighter` - Freighter wallet
2. `window.stellar` - Stellar Wallet
3. `window.__stellar__` - Other Stellar extensions
4. `window.StellarWallet` - Alternative injection
5. `window.xrpl.stellar` - XRPL Stellar integration

## Supported Wallets

- **Freighter** (most common) - https://www.freighter.app/
- **Stellar Wallet** - Browser extension stores
- **Other Stellar Extensions**

## Playing Without a Wallet (Demo Mode)

You can now play the game without connecting a wallet:

1. **Place your ships** - Select and place all 5 ships on your board
2. **Generate commitment** - Click "GENERATE COMMITMENT" (wallet optional)
3. **Battle** - Play against the AI
4. **Proofs** - ZK proofs will be simulated in demo mode

No wallet connection required!

## Connecting a Wallet (Optional)

### 1. Install a Wallet Extension
- **Freighter**: https://www.freighter.app/
- **Stellar Wallet**: Available on browser extension stores

### 2. Refresh the Page
After installing, refresh the app. The wallet button should show "🔗 CONNECT WALLET"

### 3. Click Connect
Click the wallet button. Your wallet extension will prompt you to approve the connection.

### 4. Verify Connection
Once connected, the button will show your public key: `✓ GXXXXX...`

## Troubleshooting

### Wallet Not Detected?

1. **Check browser console** (F12 → Console)
   - Look for logs starting with 🔍, ✓, ⏳, or ❌
   - These show wallet detection status

2. **Verify wallet is installed and enabled**
   - Check browser extensions
   - Make sure extension is enabled
   - Try refreshing the page

3. **Check wallet injection in console**
   ```javascript
   // Type in console:
   window.freighter      // Should show wallet object
   window.stellar        // Should  connection
- Commitments and proofs will be simulated
- No on-chain transactions will occur

## For Developers

The wallet detection logic is in `src/lib/stellar.ts`:

```typescript
// Polls for wallet availability (up to 5 seconds)
async function waitForWallet(maxAttempts = 50): Promise<any>

// Connects to the detected wallet
export async function connectWallet(): Promise<WalletAPI>
```

The `useWallet` hook in `src/hooks/useWallet.ts` handles:
- Checking wallet availability on component mount
- Managing connection state
- Error handling

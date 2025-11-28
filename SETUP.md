# 🔑 Setup Guide: Getting Keys and RPC URLs

## Getting Your Private Key

### Option 1: From MetaMask (Recommended for Testing)

1. **Open MetaMask** browser extension
2. Click on the **three dots** (⋮) next to your account name
3. Select **"Account Details"**
4. Click **"Export Private Key"**
5. Enter your MetaMask password
6. Copy the private key (starts with `0x`)

⚠️ **Security Warning**: Never share your private key or commit it to version control!

### Option 2: Generate a New Test Wallet

You can generate a new wallet specifically for testing:

```bash
# Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Or use an online tool like [vanity-eth](https://vanity-eth.tk/) (for testing only).

### Option 3: Use Hardhat's Default Accounts

For local testing, Hardhat provides default accounts. You can use:
- Private key: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`
- This is Hardhat's first default account (for local networks only!)

## Getting RPC URLs

### For Local Development (Hardhat)

If you're running local Hardhat nodes:

```bash
# Terminal 1 - Start first Hardhat node
npx hardhat node --port 8545

# Terminal 2 - Start second Hardhat node  
npx hardhat node --port 8546
```

Then use:
- `CHAIN1_RPC_URL=http://localhost:8545`
- `CHAIN2_RPC_URL=http://localhost:8546`

### For Test Networks (Sepolia, Mumbai, etc.)

#### Sepolia (Ethereum Testnet)
- **RPC URL**: Get from [Alchemy](https://www.alchemy.com/) or [Infura](https://www.infura.io/)
  - Alchemy: Create account → Create App → Copy HTTPS URL
  - Infura: Create account → Create Project → Copy Endpoint URL
- Example: `https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY`

#### Mumbai (Polygon Testnet)
- **RPC URL**: Get from [Alchemy](https://www.alchemy.com/) or [Infura](https://www.infura.io/)
- Example: `https://polygon-mumbai.g.alchemy.com/v2/YOUR_API_KEY`

#### Other Test Networks
- **Goerli**: `https://goerli.infura.io/v3/YOUR_API_KEY`
- **BSC Testnet**: `https://data-seed-prebsc-1-s1.binance.org:8545/`
- **Avalanche Fuji**: `https://api.avax-test.network/ext/bc/C/rpc`

### Free RPC Providers

1. **Alchemy** (Recommended)
   - Sign up at https://www.alchemy.com/
   - Create a new app
   - Copy the HTTPS URL

2. **Infura**
   - Sign up at https://www.infura.io/
   - Create a new project
   - Copy the endpoint URL

3. **Public RPCs** (Less reliable, for testing only)
   - Sepolia: `https://rpc.sepolia.org`
   - Mumbai: `https://rpc-mumbai.maticvigil.com`

## Complete .env File Example

Create a `.env` file in the root directory:

```bash
# Chain 1 Configuration (e.g., Sepolia)
CHAIN1_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY
CHAIN1_BRIDGE_ADDRESS=
CHAIN1_TOKEN_ADDRESS=

# Chain 2 Configuration (e.g., Mumbai)
CHAIN2_RPC_URL=https://polygon-mumbai.g.alchemy.com/v2/YOUR_API_KEY
CHAIN2_BRIDGE_ADDRESS=
CHAIN2_TOKEN_ADDRESS=

# Wallet Private Key (from MetaMask or generated)
PRIVATE_KEY=0xYOUR_PRIVATE_KEY_HERE

# Frontend Configuration (same URLs as above)
VITE_CHAIN1_RPC=https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY
VITE_CHAIN2_RPC=https://polygon-mumbai.g.alchemy.com/v2/YOUR_API_KEY
VITE_CHAIN1_BRIDGE=
VITE_CHAIN2_BRIDGE=
VITE_API_URL=http://localhost:8080
```

## Quick Setup for Local Testing

If you just want to test locally without external services:

1. **Start two Hardhat nodes:**
   ```bash
   # Terminal 1
   npx hardhat node --port 8545
   
   # Terminal 2
   npx hardhat node --port 8546
   ```

2. **Use this .env:**
   ```bash
   CHAIN1_RPC_URL=http://localhost:8545
   CHAIN2_RPC_URL=http://localhost:8546
   PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
   
   VITE_CHAIN1_RPC=http://localhost:8545
   VITE_CHAIN2_RPC=http://localhost:8546
   VITE_API_URL=http://localhost:8080
   ```

3. **Get test ETH** (for local networks, Hardhat provides accounts with ETH automatically)

## Security Best Practices

1. ✅ **Never commit `.env` to git** (it's in `.gitignore`)
2. ✅ **Use separate wallets** for testing vs production
3. ✅ **Never share private keys** publicly
4. ✅ **Use test networks** for development
5. ✅ **Keep minimal funds** in test wallets

## Troubleshooting

### "Insufficient funds" error
- Make sure your wallet has test tokens/ETH on the test network
- For local Hardhat nodes, accounts come pre-funded

### "Invalid RPC URL" error
- Check that your RPC URL is correct
- Verify your API key is valid
- Try a different RPC provider

### "Private key format error"
- Ensure your private key starts with `0x`
- Check for extra spaces or newlines
- Private key should be 66 characters (0x + 64 hex chars)


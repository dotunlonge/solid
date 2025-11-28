# 🌉 Mini Cross-Chain Bridge Demo

A demonstration of a cross-chain bridge that transfers tokens between two test networks using Rust, Solidity, and Ethers.js.

## Architecture

- **Solidity Contracts**: Bridge and Token contracts deployed on both chains
- **Rust Backend**: Relayer service that monitors events and processes cross-chain transfers
- **Frontend Dashboard**: Web interface built with Ethers.js for monitoring and initiating transfers

## Project Structure

```
solid/
├── contracts/          # Solidity smart contracts
│   ├── Bridge.sol     # Bridge contract for locking/unlocking tokens
│   └── Token.sol      # ERC20 token contract
├── rust-bridge/        # Rust relayer service
│   └── src/
│       └── main.rs    # Event monitoring and relaying logic
├── frontend/           # Dashboard UI
│   ├── index.html
│   └── main.js        # Ethers.js integration
├── scripts/            # Deployment scripts
│   ├── deploy-chain1.js
│   ├── deploy-chain2.js
│   └── link-bridges.js
└── README.md
```

## Prerequisites

- Node.js (v18+)
- Rust (latest stable)
- Hardhat
- Two test networks (or local Hardhat nodes)

## Setup

### 1. Install Dependencies

```bash
# Install Node.js dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..

# Rust dependencies will be installed on first build
```

### 2. Configure Environment

Create a `.env` file in the root directory. See **[SETUP.md](./SETUP.md)** for detailed instructions on getting your private key and RPC URLs.

**Quick setup for local testing:**

```bash
# Chain 1 Configuration
CHAIN1_RPC_URL=http://localhost:8545
CHAIN1_BRIDGE_ADDRESS=
CHAIN1_TOKEN_ADDRESS=

# Chain 2 Configuration
CHAIN2_RPC_URL=http://localhost:8546
CHAIN2_BRIDGE_ADDRESS=
CHAIN2_TOKEN_ADDRESS=

# Wallet (for relayer) - Use Hardhat's default account for local testing
PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

# Frontend Configuration
VITE_CHAIN1_RPC=http://localhost:8545
VITE_CHAIN2_RPC=http://localhost:8546
VITE_CHAIN1_BRIDGE=
VITE_CHAIN2_BRIDGE=
VITE_API_URL=http://localhost:8080
```

**For test networks (Sepolia, Mumbai, etc.):**
- Get RPC URLs from [Alchemy](https://www.alchemy.com/) or [Infura](https://www.infura.io/)
- Get private key from MetaMask (Account Details → Export Private Key)
- See [SETUP.md](./SETUP.md) for complete instructions

### 3. Deploy Contracts

#### Deploy to Chain 1:
```bash
npm run deploy:chain1
```

#### Deploy to Chain 2:
```bash
npm run deploy:chain2
```

After deployment, update your `.env` file with the deployed contract addresses.

### 4. Link Bridges

After deploying both bridges, link them using the provided script:

```bash
npm run link
```

This will automatically link both bridges to each other using the addresses from your `.env` file.

### 5. Start the Rust Relayer

```bash
cd rust-bridge
cargo run
```

The relayer will:
- Monitor Lock events on both chains
- Process transfers and call unlock on the target chain
- Serve an API at `http://localhost:8080`

### 6. Start the Frontend

```bash
npm run frontend
```

Or manually:
```bash
cd frontend
npm run dev
```

The dashboard will be available at `http://localhost:3000`

## Usage

1. **Connect Wallet**: Connect your MetaMask or Web3 wallet to both chains
2. **View Statistics**: The dashboard shows total transfers and amounts
3. **Initiate Transfer**: 
   - Select source chain
   - Enter recipient address
   - Enter amount
   - Click "Transfer"
4. **Monitor Transfers**: View all recent transfers in the transfers list

## How It Works

1. **Lock**: User calls `lock()` on the source chain bridge, burning tokens
2. **Event**: Bridge emits a `Lock` event with transfer details
3. **Relay**: Rust relayer detects the event and calls `unlock()` on target chain
4. **Unlock**: Target chain bridge mints tokens to the recipient

## Development

### Compile Contracts
```bash
npm run compile
```

### Run Tests
```bash
npm test
```

### Build Rust Service
```bash
cd rust-bridge
cargo build --release
```

## Security Notes

⚠️ **This is a demo project for educational purposes only.**

For production use, you would need:
- Proper cryptographic proofs (e.g., Merkle proofs)
- Multi-signature oracles
- Economic security mechanisms
- Comprehensive testing and audits
- Rate limiting and access controls

## License

MIT

# solid

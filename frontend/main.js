import { ethers } from 'ethers';
import axios from 'axios';

// Configuration - Update these with your deployed contract addresses
const CONFIG = {
    chain1: {
        rpc: import.meta.env.VITE_CHAIN1_RPC || 'http://localhost:8545',
        bridgeAddress: import.meta.env.VITE_CHAIN1_BRIDGE || '',
        chainId: 31337, // Hardhat default - both chains use same ID but different RPC ports
    },
    chain2: {
        rpc: import.meta.env.VITE_CHAIN2_RPC || 'http://localhost:8546',
        bridgeAddress: import.meta.env.VITE_CHAIN2_BRIDGE || '',
        chainId: 31337, // Hardhat default - both chains use same ID but different RPC ports
    },
    apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:8080',
};

// Debug: Log environment variables (only in development)
if (import.meta.env.DEV) {
    console.log('Environment check:');
    console.log('VITE_CHAIN1_BRIDGE:', import.meta.env.VITE_CHAIN1_BRIDGE);
    console.log('VITE_CHAIN2_BRIDGE:', import.meta.env.VITE_CHAIN2_BRIDGE);
    console.log('CONFIG.chain1.bridgeAddress:', CONFIG.chain1.bridgeAddress);
    console.log('CONFIG.chain2.bridgeAddress:', CONFIG.chain2.bridgeAddress);
}

// Bridge ABI (simplified)
const BRIDGE_ABI = [
    "function lock(address to, uint256 amount, uint256 targetChainId, uint256 nonce) external",
    "function getBalance(address account) external view returns (uint256)",
    "function token() external view returns (address)",
    "event Lock(address indexed from, address indexed to, uint256 amount, uint256 nonce, uint256 targetChainId)",
    "event Unlock(address indexed to, uint256 amount, uint256 nonce)",
];

// Token ABI
const TOKEN_ABI = [
    "function balanceOf(address account) external view returns (uint256)",
    "function decimals() external view returns (uint8)",
    "function faucet(uint256 amount) external",
    "function symbol() external view returns (string)",
];

let browserProvider = null;
let currentSigner = null;
let userAddress = null;
let bridges = {};

// Helper function to switch network in MetaMask
async function switchNetwork(chainId) {
    if (!window.ethereum) return false;
    
    try {
        // Try to switch to the network
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: `0x${chainId.toString(16)}` }],
        });
        return true;
    } catch (switchError) {
        // If the network doesn't exist, try to add it
        if (switchError.code === 4902) {
            try {
                const config = chainId === CONFIG.chain1.chainId ? CONFIG.chain1 : CONFIG.chain2;
                await window.ethereum.request({
                    method: 'wallet_addEthereumChain',
                    params: [{
                        chainId: `0x${chainId.toString(16)}`,
                        chainName: `Chain ${chainId}`,
                        nativeCurrency: {
                            name: 'ETH',
                            symbol: 'ETH',
                            decimals: 18
                        },
                        rpcUrls: [config.rpc],
                    }],
                });
                return true;
            } catch (addError) {
                console.error('Failed to add network:', addError);
                return false;
            }
        }
        return false;
    }
}

// Connect wallet function
async function connectWallet() {
    try {
        if (!window.ethereum) {
            showAlert('Please install MetaMask or another Web3 wallet', 'error');
            return;
        }

        // Request account access
        await window.ethereum.request({ method: 'eth_requestAccounts' });
        
        // Create browser provider
        browserProvider = new ethers.BrowserProvider(window.ethereum);
        currentSigner = await browserProvider.getSigner();
        userAddress = await currentSigner.getAddress();

        // Initialize bridge contracts for both chains
        await initializeBridges();
        
        // Update status
        updateChainStatus(1, userAddress);
        updateChainStatus(2, userAddress);
        
        // Hide connect button
        const connectBtn = document.getElementById('connectWalletBtn');
        if (connectBtn) {
            connectBtn.style.display = 'none';
        }
        
        // Balance updates removed
        
        showAlert('Wallet connected successfully', 'success');
    } catch (error) {
        console.error('Connection error:', error);
        if (error.code === 4001) {
            showAlert('Please connect your wallet in MetaMask', 'error');
        } else {
            showAlert(`Failed to connect: ${error.message}`, 'error');
        }
    }
}

// Initialize bridge contracts
async function initializeBridges() {
    // Initialize bridge contracts for both chains
    if (CONFIG.chain1.bridgeAddress && CONFIG.chain1.bridgeAddress !== '') {
        try {
            const chain1Provider = new ethers.JsonRpcProvider(CONFIG.chain1.rpc, {
                name: 'Chain 1',
                chainId: CONFIG.chain1.chainId,
            });
            
            // Test connection with timeout and better error handling
            try {
                const blockNumber = await Promise.race([
                    chain1Provider.getBlockNumber(),
                    new Promise((_, reject) => 
                        setTimeout(() => reject(new Error('Connection timeout')), 10000)
                    )
                ]);
                if (import.meta.env.DEV) {
                    console.log(`Chain 1 RPC connected, block: ${blockNumber}`);
                }
            } catch (connError) {
                console.error('Chain 1 RPC connection failed:', connError);
                // Don't throw - allow bridge to be initialized anyway, error will show in balance check
                if (import.meta.env.DEV) {
                    console.warn('Chain 1 RPC test failed, but continuing initialization');
                }
            }
            
            bridges[1] = {
                address: CONFIG.chain1.bridgeAddress,
                provider: chain1Provider,
                contract: new ethers.Contract(
                    CONFIG.chain1.bridgeAddress,
                    BRIDGE_ABI,
                    chain1Provider
                )
            };
            if (userAddress) {
                updateChainStatus(1, userAddress);
            }
            if (import.meta.env.DEV) {
                console.log('Chain 1 bridge initialized:', CONFIG.chain1.bridgeAddress);
            }
        } catch (e) {
            console.error('Chain 1 setup error:', e);
            if (import.meta.env.DEV) {
                showAlert(`Chain 1 setup failed: ${e.message}`, 'error');
            }
        }
    } else {
        if (import.meta.env.DEV) {
            console.warn('Chain 1 bridge address not configured');
        }
    }

    if (CONFIG.chain2.bridgeAddress && CONFIG.chain2.bridgeAddress !== '') {
        try {
            const chain2Provider = new ethers.JsonRpcProvider(CONFIG.chain2.rpc, {
                name: 'Chain 2',
                chainId: CONFIG.chain2.chainId,
            });
            
            // Test connection with timeout and better error handling
            try {
                const blockNumber = await Promise.race([
                    chain2Provider.getBlockNumber(),
                    new Promise((_, reject) => 
                        setTimeout(() => reject(new Error('Connection timeout')), 10000)
                    )
                ]);
                if (import.meta.env.DEV) {
                    console.log(`Chain 2 RPC connected, block: ${blockNumber}`);
                }
            } catch (connError) {
                console.error('Chain 2 RPC connection failed:', connError);
                // Don't throw - allow bridge to be initialized anyway, error will show in balance check
                if (import.meta.env.DEV) {
                    console.warn('Chain 2 RPC test failed, but continuing initialization');
                }
            }
            
            bridges[2] = {
                address: CONFIG.chain2.bridgeAddress,
                provider: chain2Provider,
                contract: new ethers.Contract(
                    CONFIG.chain2.bridgeAddress,
                    BRIDGE_ABI,
                    chain2Provider
                )
            };
            if (userAddress) {
                updateChainStatus(2, userAddress);
            }
            if (import.meta.env.DEV) {
                console.log('Chain 2 bridge initialized:', CONFIG.chain2.bridgeAddress);
            }
        } catch (e) {
            console.error('Chain 2 setup error:', e);
            if (import.meta.env.DEV) {
                showAlert(`Chain 2 setup failed: ${e.message}`, 'error');
            }
        }
    } else {
        if (import.meta.env.DEV) {
            console.warn('Chain 2 bridge address not configured');
        }
    }
}

// Initialize connections
async function init() {
    if (import.meta.env.DEV) {
        console.log('Initializing...');
        console.log('Chain 1 bridge:', CONFIG.chain1.bridgeAddress);
        console.log('Chain 2 bridge:', CONFIG.chain2.bridgeAddress);
    }
    
    // Initialize bridges even without wallet connection
    await initializeBridges();
    
    // Update status based on bridge configuration
    if (bridges[1]) {
        updateChainStatus(1, 'Not Connected');
    }
    if (bridges[2]) {
        updateChainStatus(2, 'Not Connected');
    }
    
    // Setup connect wallet button
    const connectBtn = document.getElementById('connectWalletBtn');
    if (connectBtn) {
        if (window.ethereum) {
            connectBtn.style.display = 'block';
            connectBtn.addEventListener('click', connectWallet);
            
            // Check if already connected
            try {
                const accounts = await window.ethereum.request({ method: 'eth_accounts' });
                if (accounts.length > 0) {
                    await connectWallet();
                }
            } catch (e) {
                console.error('Auto-connect error:', e);
            }
            
            // Listen for account changes
            window.ethereum.on('accountsChanged', (accounts) => {
                if (accounts.length > 0) {
                    connectWallet();
                } else {
                    // Disconnected
                    userAddress = null;
                    updateChainStatus(1, 'Not Connected');
                    updateChainStatus(2, 'Not Connected');
                }
            });
        } else {
            showAlert('Please install MetaMask or another Web3 wallet', 'error');
        }
    }

    // Start polling for transfers
    pollTransfers();
    setInterval(pollTransfers, 5000);
}

function updateChainStatus(chainId, address) {
    const statusEl = document.getElementById(`chain${chainId}Status`);
    const addressEl = document.getElementById(`chain${chainId}Address`);
    const badgeEl = document.getElementById(`chain${chainId}Badge`);
    
    if (statusEl && addressEl && badgeEl) {
        if (address && address !== 'Not Connected' && ethers.isAddress(address)) {
            statusEl.classList.add('active');
            // Show same address for both chains (same wallet works on both chains)
            addressEl.textContent = `${address.slice(0, 6)}...${address.slice(-4)}`;
            badgeEl.classList.add('connected');
        } else {
            // Show bridge is configured but wallet not connected
            statusEl.classList.remove('active');
            if (bridges[chainId]) {
                addressEl.textContent = 'Bridge Ready';
                badgeEl.classList.remove('connected');
            } else {
                addressEl.textContent = 'Not Configured';
                badgeEl.classList.remove('connected');
            }
        }
    }
}

async function pollTransfers() {
    try {
        const response = await axios.get(`${CONFIG.apiUrl}/transfers`);
        const transfers = response.data;
        updateTransfersList(transfers);

        const statsResponse = await axios.get(`${CONFIG.apiUrl}/stats`);
        const stats = statsResponse.data;
        updateStats(stats);
    } catch (error) {
        // Silently fail - API might not be running
        console.error('Error fetching transfers:', error);
    }
}

function updateStats(stats) {
    document.getElementById('totalTransfers').textContent = stats.total_transfers || 0;
    const totalAmount = stats.total_amount || '0';
    document.getElementById('totalAmount').textContent = parseFloat(totalAmount).toLocaleString('en-US', { maximumFractionDigits: 2 });
    document.getElementById('chain1Transfers').textContent = stats.chain1_transfers || 0;
    document.getElementById('chain2Transfers').textContent = stats.chain2_transfers || 0;
}

function updateTransfersList(transfers) {
    const listEl = document.getElementById('transfersList');
    
    if (transfers.length === 0) {
        listEl.innerHTML = '<div class="empty-state"><div class="empty-state-text">No transfers recorded</div></div>';
        return;
    }

    listEl.innerHTML = transfers.slice().reverse().map(transfer => {
        const date = new Date(transfer.timestamp * 1000);
        const formattedDate = date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            year: 'numeric' 
        });
        const formattedTime = date.toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        
        return `
            <div class="transfer-item">
                <div class="transfer-details">
                    <div class="transfer-detail">
                        <div class="transfer-detail-label">From</div>
                        <div class="transfer-detail-value">${transfer.from.slice(0, 8)}...${transfer.from.slice(-6)}</div>
                    </div>
                    <div class="transfer-detail">
                        <div class="transfer-detail-label">To</div>
                        <div class="transfer-detail-value">${transfer.to.slice(0, 8)}...${transfer.to.slice(-6)}</div>
                    </div>
                    <div class="transfer-detail">
                        <div class="transfer-detail-label">Chain</div>
                        <div class="transfer-detail-value">Chain ${transfer.chain_id}</div>
                    </div>
                    <div class="transfer-detail">
                        <div class="transfer-detail-label">Date</div>
                        <div class="transfer-detail-value">${formattedDate} ${formattedTime}</div>
                    </div>
                </div>
                <div class="transfer-amount-section">
                    <div class="transfer-amount">${parseFloat(ethers.formatEther(transfer.amount)).toLocaleString('en-US', { maximumFractionDigits: 6 })}</div>
                    <span class="status-badge completed">Completed</span>
                </div>
            </div>
        `;
    }).join('');
}

document.getElementById('transferForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!window.ethereum) {
        showAlert('Please install MetaMask or another Web3 wallet', 'error');
        return;
    }

    const fromChain = parseInt(document.getElementById('fromChain').value);
    const toAddress = document.getElementById('toAddress').value;
    const amountInput = document.getElementById('amount').value;
    const toChain = fromChain === 1 ? 2 : 1;

    // Validate amount
    if (!amountInput || amountInput === '' || parseFloat(amountInput) <= 0) {
        showAlert('Please enter a valid amount greater than 0', 'error');
        return;
    }

    const amount = amountInput.trim();

    // Validate address
    if (!ethers.isAddress(toAddress)) {
        showAlert('Invalid recipient address', 'error');
        return;
    }

    // Check if bridge is configured
    if (!bridges[fromChain]) {
        const bridgeAddress = fromChain === 1 ? CONFIG.chain1.bridgeAddress : CONFIG.chain2.bridgeAddress;
        if (!bridgeAddress || bridgeAddress === '') {
            showAlert(`Bridge contract not configured for Chain ${fromChain}. Please set VITE_CHAIN${fromChain}_BRIDGE in .env and restart the frontend server.`, 'error');
        } else {
            showAlert(`Bridge contract not initialized. Please refresh the page.`, 'error');
            // Try to initialize now
            await initializeBridges();
            if (!bridges[fromChain]) {
                showAlert(`Failed to initialize bridge. Bridge address: ${bridgeAddress}`, 'error');
                return;
            }
        }
        return;
    }

    try {
        const transferBtn = document.getElementById('transferBtn');
        transferBtn.disabled = true;
        transferBtn.textContent = 'Processing Transaction...';

        // Switch to Hardhat network (31337) - both chains use this ID
        const config = fromChain === 1 ? CONFIG.chain1 : CONFIG.chain2;
        const hardhatChainId = 31337; // Both Hardhat nodes use this
        const currentChainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
        const currentChainId = parseInt(currentChainIdHex, 16);
        const targetChainIdHex = `0x${hardhatChainId.toString(16)}`;
        
        if (currentChainId !== hardhatChainId) {
            showAlert(`Switching MetaMask to Hardhat network (Chain ID ${hardhatChainId}) for ${config.rpc}...`, 'info');
            const switched = await switchNetwork(hardhatChainId);
            if (!switched) {
                throw new Error(`Please add Hardhat network in MetaMask: Chain ID ${hardhatChainId}, RPC: ${config.rpc}`);
            }
            // Wait for network switch
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            // Verify switch
            const newChainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
            const newChainId = parseInt(newChainIdHex, 16);
            if (newChainId !== hardhatChainId) {
                throw new Error(`Network switch failed. Please manually switch MetaMask to Chain ID ${hardhatChainId} with RPC: ${config.rpc}`);
            }
            
            // Refresh provider
            browserProvider = new ethers.BrowserProvider(window.ethereum);
            currentSigner = await browserProvider.getSigner();
        }

        // Get token address using the chain-specific provider (read-only)
        // This uses the RPC URL directly, not MetaMask's network
        let tokenAddress;
        try {
            tokenAddress = await bridges[fromChain].contract.token();
            if (!tokenAddress || tokenAddress === ethers.ZeroAddress) {
                throw new Error('Token address is zero. Bridge contract may not be properly deployed.');
            }
        } catch (tokenError) {
            const errorMsg = tokenError.message || 'Unknown error';
            if (errorMsg.includes('BAD_DATA') || errorMsg.includes('decode') || errorMsg.includes('0x')) {
                throw new Error(`Cannot read bridge contract at ${bridges[fromChain].address} on Chain ${fromChain}. Contract may not be deployed. Run: npm run deploy:chain${fromChain}`);
            }
            if (errorMsg.includes('network changed') || errorMsg.includes('NETWORK_ERROR')) {
                throw new Error(`Network mismatch detected. Ensure MetaMask is on Chain ID ${hardhatChainId} with RPC ${config.rpc}`);
            }
            throw new Error(`Failed to get token address: ${errorMsg}`);
        }
        
        // Create contract instances with the signer for transactions
        const bridgeContract = new ethers.Contract(
            bridges[fromChain].address,
            BRIDGE_ABI,
            currentSigner
        );
        
        const tokenContract = new ethers.Contract(tokenAddress, TOKEN_ABI, currentSigner);
        let decimals;
        try {
            decimals = await tokenContract.decimals();
        } catch (decimalsError) {
            throw new Error(`Cannot read token contract at ${tokenAddress}. Error: ${decimalsError.message}`);
        }
        
        // Parse amount using token decimals (not ETH decimals)
        let amountWei;
        try {
            amountWei = ethers.parseUnits(amount, decimals);
            if (import.meta.env.DEV) {
                console.log('Amount input:', amount);
                console.log('Token decimals:', decimals);
                console.log('Amount in Wei:', amountWei.toString());
                console.log('Amount formatted:', ethers.formatUnits(amountWei, decimals));
            }
            
            if (amountWei === 0n) {
                throw new Error('Amount cannot be zero');
            }
        } catch (error) {
            showAlert(`Invalid amount: ${error.message}`, 'error');
            transferBtn.disabled = false;
            transferBtn.textContent = 'Initiate Transfer';
            return;
        }

        // Check token balance
        try {
            const balance = await tokenContract.balanceOf(userAddress);
            
            if (import.meta.env.DEV) {
                console.log('Token balance:', ethers.formatUnits(balance, decimals));
                console.log('Required amount:', ethers.formatUnits(amountWei, decimals));
            }
            
            if (balance < amountWei) {
                showAlert(`Insufficient balance. You have ${ethers.formatUnits(balance, decimals)} tokens, but need ${ethers.formatUnits(amountWei, decimals)}`, 'error');
                transferBtn.disabled = false;
                transferBtn.textContent = 'Initiate Transfer';
                return;
            }
        } catch (error) {
            console.warn('Could not check balance:', error);
            // Continue anyway - the transaction will fail if insufficient balance
        }

        // Generate nonce: timestamp + random to prevent collisions
        const nonce = Date.now() * 1000 + Math.floor(Math.random() * 1000);

        showAlert(`Preparing transfer of ${ethers.formatUnits(amountWei, decimals)} tokens to ${toAddress.slice(0, 6)}...${toAddress.slice(-4)} on Chain ${toChain}...`, 'success');
        showAlert('Note: MetaMask will show the bridge contract address and 0 ETH. This is normal - the tokens are burned via the contract call.', 'info');

        const tx = await bridgeContract.lock(
            toAddress,
            amountWei,
            toChain,
            nonce
        );

        showAlert(`Transaction submitted: ${tx.hash.slice(0, 10)}...${tx.hash.slice(-8)}`, 'success');
        
        await tx.wait();
        showAlert('Transfer completed successfully. Tokens locked on source chain.', 'success');

        transferBtn.disabled = false;
        transferBtn.textContent = 'Initiate Transfer';
        document.getElementById('transferForm').reset();
        
        // Refresh transfers
        pollTransfers();
    } catch (error) {
        console.error('Transfer error:', error);
        let errorMessage = error.message || error.toString() || 'Unknown error';
        
        // Provide more helpful error messages
        if (errorMessage.includes('user rejected') || errorMessage.includes('User denied')) {
            errorMessage = 'Transaction cancelled by user';
        } else if (errorMessage.includes('insufficient funds')) {
            errorMessage = 'Insufficient funds for transaction';
        } else if (errorMessage.includes('BAD_DATA') || errorMessage.includes('decode')) {
            errorMessage = `Contract error: ${errorMessage}. Make sure contracts are deployed on Chain ${fromChain}.`;
        } else if (errorMessage.includes('network') || errorMessage.includes('ECONNREFUSED') || errorMessage.includes('fetch failed')) {
            errorMessage = `Network error: ${errorMessage}. Check that Hardhat nodes are running (npm run nodes).`;
        } else if (errorMessage.includes('replacement fee too low')) {
            errorMessage = 'Transaction already pending. Please wait or increase gas.';
        }
        
        // Show full error in console for debugging
        if (import.meta.env.DEV) {
            console.error('Full error details:', error);
        }
        
        showAlert(`Transfer failed: ${errorMessage}`, 'error');
        document.getElementById('transferBtn').disabled = false;
        document.getElementById('transferBtn').textContent = 'Initiate Transfer';
    }
});

function showAlert(message, type) {
    const container = document.getElementById('alertContainer');
    const alert = document.createElement('div');
    alert.className = `alert ${type}`;
    alert.textContent = message;
    container.innerHTML = '';
    container.appendChild(alert);
    
    setTimeout(() => {
        alert.remove();
    }, 5000);
}

// Balance update functions removed - UI elements removed
// async function updateChainBalance(chainNum) {
//     if (!userAddress) {
//         const balanceEl = document.getElementById(`tokenBalance${chainNum}`);
//         if (balanceEl) {
//             balanceEl.textContent = 'Connect wallet';
//         }
//         return;
//     }
//     
//     const bridgeContract = bridges[chainNum];
//     if (!bridgeContract) {
//         const balanceEl = document.getElementById(`tokenBalance${chainNum}`);
//         if (balanceEl) {
//             balanceEl.textContent = 'Not configured';
//         }
//         return;
//     }
//     
//     try {
//         // Test if provider is accessible with timeout
//         try {
//             const blockNumber = await Promise.race([
//                 bridgeContract.provider.getBlockNumber(),
//                 new Promise((_, reject) => 
//                     setTimeout(() => reject(new Error('RPC timeout')), 10000)
//                 )
//             ]);
//             if (import.meta.env.DEV) {
//                 console.log(`Chain ${chainNum} connected, block: ${blockNumber}`);
//             }
//         } catch (providerError) {
//             console.error(`Chain ${chainNum} provider error:`, providerError);
//             const balanceEl = document.getElementById(`tokenBalance${chainNum}`);
//             if (balanceEl) {
//                 const config = chainNum === 1 ? CONFIG.chain1 : CONFIG.chain2;
//                 const errorMsg = providerError.message || '';
//                 if (errorMsg.includes('timeout') || errorMsg.includes('ECONNREFUSED') || errorMsg.includes('fetch failed')) {
//                     balanceEl.textContent = `RPC unavailable (check nodes)`;
//                 } else if (errorMsg.includes('CORS')) {
//                     balanceEl.textContent = `CORS error`;
//                 } else {
//                     balanceEl.textContent = `RPC error`;
//                 }
//             }
//             return;
//         }
//         
//         const tokenAddress = await bridgeContract.contract.token();
//         const tokenContract = new ethers.Contract(tokenAddress, TOKEN_ABI, bridgeContract.provider);
//         const balance = await tokenContract.balanceOf(userAddress);
//         const decimals = await tokenContract.decimals();
//         const symbol = await tokenContract.symbol();
//         
//         const balanceEl = document.getElementById(`tokenBalance${chainNum}`);
//         if (balanceEl) {
//             const formattedBalance = ethers.formatUnits(balance, decimals);
//             balanceEl.textContent = `${parseFloat(formattedBalance).toLocaleString('en-US', { maximumFractionDigits: 4 })} ${symbol}`;
//         }
//         
//         if (import.meta.env.DEV) {
//             console.log(`Chain ${chainNum} balance: ${ethers.formatUnits(balance, decimals)} ${symbol}`);
//         }
//     } catch (error) {
//         console.error(`Error updating Chain ${chainNum} balance:`, error);
//         const balanceEl = document.getElementById(`tokenBalance${chainNum}`);
//         if (balanceEl) {
//             // Show more specific error message
//             if (error.message && error.message.includes('ECONNREFUSED')) {
//                 balanceEl.textContent = 'RPC unavailable';
//             } else if (error.message && error.message.includes('network')) {
//                 balanceEl.textContent = 'Network error';
//             } else {
//                 balanceEl.textContent = 'Error';
//             }
//         }
//     }
// }

// Balance update functions removed - UI elements removed
// async function updateTokenBalance() {
//     await updateChainBalance(1);
//     await updateChainBalance(2);
// }

// Faucet function for a specific chain
async function getFaucetTokens(chainNum) {
    if (!userAddress) {
        showAlert('Please connect your wallet first', 'error');
        return;
    }

    const bridgeContract = bridges[chainNum];
    if (!bridgeContract) {
        showAlert(`Chain ${chainNum} bridge not configured`, 'error');
        return;
    }

    // Show warning about MetaMask security alert
    const proceed = confirm(
        `Requesting test tokens for Chain ${chainNum}.\n\n` +
        'MetaMask may show a security warning because this is an unverified contract.\n\n' +
        'This is SAFE for local test networks. Click "I understand" in MetaMask to proceed.\n\n' +
        'Continue with faucet request?'
    );
    
    if (!proceed) {
        return;
    }

    const faucetBtn = document.getElementById(`faucetBtn${chainNum}`);
    if (faucetBtn) {
        faucetBtn.disabled = true;
        faucetBtn.textContent = 'Requesting...';
    }

    try {
        // Switch to the correct network if needed
        const config = chainNum === 1 ? CONFIG.chain1 : CONFIG.chain2;
        if (window.ethereum) {
            const currentChainId = await window.ethereum.request({ method: 'eth_chainId' });
            const targetChainId = `0x${config.chainId.toString(16)}`;
            
            if (currentChainId !== targetChainId) {
                showAlert(`Switching to Chain ${chainNum}...`, 'success');
                const switched = await switchNetwork(config.chainId);
                if (!switched) {
                    throw new Error(`Failed to switch to Chain ${chainNum}. Please switch manually in MetaMask.`);
                }
                await new Promise(resolve => setTimeout(resolve, 1000));
                browserProvider = new ethers.BrowserProvider(window.ethereum);
                currentSigner = await browserProvider.getSigner();
            }
        }
        
        // Verify RPC connection first with direct fetch test
        try {
            const testResponse = await fetch(config.rpc, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    jsonrpc: '2.0',
                    method: 'eth_blockNumber',
                    params: [],
                    id: 1
                })
            });
            
            if (!testResponse.ok) {
                throw new Error(`RPC returned status ${testResponse.status}`);
            }
            
            const testData = await testResponse.json();
            if (testData.error) {
                throw new Error(`RPC error: ${testData.error.message || 'Unknown error'}`);
            }
            
            if (import.meta.env.DEV) {
                console.log(`Chain ${chainNum} RPC verified via fetch, block: ${testData.result}`);
            }
        } catch (rpcError) {
            const errorMsg = rpcError.message || 'Unknown error';
            if (errorMsg.includes('timeout') || errorMsg.includes('ECONNREFUSED') || errorMsg.includes('fetch failed') || errorMsg.includes('Failed to fetch')) {
                throw new Error(`Cannot connect to Chain ${chainNum} RPC at ${config.rpc}. Make sure "npm run nodes" is running with --hostname 0.0.0.0. Restart nodes if needed.`);
            } else if (errorMsg.includes('CORS')) {
                throw new Error(`CORS error. Restart nodes with: npm run nodes`);
            } else {
                throw new Error(`Chain ${chainNum} RPC error: ${errorMsg}`);
            }
        }
        
        // Get token address from bridge
        const tokenAddress = await bridgeContract.contract.token();
        
        if (!tokenAddress || tokenAddress === ethers.ZeroAddress) {
            throw new Error(`Token address not found for Chain ${chainNum} bridge`);
        }
        
        // Create token contract with signer
        const tokenContract = new ethers.Contract(
            tokenAddress,
            TOKEN_ABI,
            currentSigner
        );

        // Verify faucet function exists by checking if contract has it
        try {
            // Try to read the contract to verify it exists
            await tokenContract.symbol();
        } catch (contractError) {
            throw new Error(`Token contract not accessible. Make sure contracts are deployed and Chain ${chainNum} node is running.`);
        }

        // Request 1000 tokens
        const amount = ethers.parseEther('1000');
        
        showAlert(`Submitting faucet request for Chain ${chainNum}... If MetaMask shows a warning, click "I understand" to proceed.`, 'success');
        
        const tx = await tokenContract.faucet(amount);
        
        showAlert('Faucet transaction submitted. Waiting for confirmation...', 'success');
        
        await tx.wait();
        showAlert(`Successfully received 1000 test tokens on Chain ${chainNum}!`, 'success');
        
        // Balance updates removed
    } catch (error) {
        console.error('Faucet error:', error);
        let errorMsg = error.message || 'Unknown error';
        
        // Provide helpful error messages
        if (errorMsg.includes('user rejected') || errorMsg.includes('User denied')) {
            errorMsg = 'Transaction cancelled by user';
        } else if (errorMsg.includes('deceptive') || errorMsg.includes('scam')) {
            errorMsg = 'MetaMask security warning detected. Please click "I understand" in MetaMask to proceed. This is safe for local test networks.';
        } else if (errorMsg.includes('ECONNREFUSED') || errorMsg.includes('fetch failed') || errorMsg.includes('network')) {
            errorMsg = `Cannot connect to Chain ${chainNum} RPC. Make sure you ran "npm run nodes" to start the Hardhat nodes.`;
        } else if (errorMsg.includes('function') && errorMsg.includes('not found')) {
            errorMsg = `Faucet function not found. You may need to redeploy contracts with the updated Token contract that includes the faucet function.`;
        } else if (errorMsg.includes('insufficient funds')) {
            errorMsg = 'Insufficient ETH for gas. Make sure your wallet has ETH on this chain.';
        }
        
        showAlert(`Faucet failed: ${errorMsg}`, 'error');
    } finally {
        if (faucetBtn) {
            faucetBtn.disabled = false;
            faucetBtn.textContent = `Get Tokens (Chain ${chainNum})`;
        }
    }
}

// Faucet buttons removed

// Initialize on load
init();

// Update balance periodically and after wallet connection
// Balance polling removed

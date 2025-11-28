import { ethers } from 'ethers';
import axios from 'axios';

// Configuration - Update these with your deployed contract addresses
const CONFIG = {
    chain1: {
        rpc: import.meta.env.VITE_CHAIN1_RPC || 'http://localhost:8545',
        bridgeAddress: import.meta.env.VITE_CHAIN1_BRIDGE || '',
        chainId: 1,
    },
    chain2: {
        rpc: import.meta.env.VITE_CHAIN2_RPC || 'http://localhost:8546',
        bridgeAddress: import.meta.env.VITE_CHAIN2_BRIDGE || '',
        chainId: 2,
    },
    apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:8080',
};

// Bridge ABI (simplified)
const BRIDGE_ABI = [
    "function lock(address to, uint256 amount, uint256 targetChainId, uint256 nonce) external",
    "function getBalance(address account) external view returns (uint256)",
    "event Lock(address indexed from, address indexed to, uint256 amount, uint256 nonce, uint256 targetChainId)",
    "event Unlock(address indexed to, uint256 amount, uint256 nonce)",
];

let providers = {};
let signers = {};
let bridges = {};

// Initialize connections
async function init() {
    try {
        if (window.ethereum) {
            await window.ethereum.request({ method: 'eth_requestAccounts' });
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();
            const address = await signer.getAddress();

            // Try to connect to both chains
            try {
                // Chain 1
                const chain1Provider = new ethers.JsonRpcProvider(CONFIG.chain1.rpc);
                const chain1Signer = new ethers.Wallet(
                    await signer.getAddress(),
                    chain1Provider
                );
                providers[1] = chain1Provider;
                signers[1] = chain1Signer;
                if (CONFIG.chain1.bridgeAddress) {
                    bridges[1] = new ethers.Contract(
                        CONFIG.chain1.bridgeAddress,
                        BRIDGE_ABI,
                        chain1Signer
                    );
                }
                updateChainStatus(1, address);
            } catch (e) {
                console.error('Chain 1 connection error:', e);
            }

            try {
                // Chain 2
                const chain2Provider = new ethers.JsonRpcProvider(CONFIG.chain2.rpc);
                const chain2Signer = new ethers.Wallet(
                    await signer.getAddress(),
                    chain2Provider
                );
                providers[2] = chain2Provider;
                signers[2] = chain2Signer;
                if (CONFIG.chain2.bridgeAddress) {
                    bridges[2] = new ethers.Contract(
                        CONFIG.chain2.bridgeAddress,
                        BRIDGE_ABI,
                        chain2Signer
                    );
                }
                updateChainStatus(2, address);
            } catch (e) {
                console.error('Chain 2 connection error:', e);
            }
        } else {
            showAlert('Please install MetaMask or another Web3 wallet', 'error');
        }
    } catch (error) {
        console.error('Initialization error:', error);
        showAlert('Failed to connect to wallet', 'error');
    }

    // Start polling for transfers
    pollTransfers();
    setInterval(pollTransfers, 5000);
}

function updateChainStatus(chainId, address) {
    const statusEl = document.getElementById(`chain${chainId}Status`);
    const addressEl = document.getElementById(`chain${chainId}Address`);
    const badgeEl = document.getElementById(`chain${chainId}Badge`);
    
    if (statusEl && addressEl) {
        statusEl.classList.add('active');
        addressEl.textContent = `${address.slice(0, 6)}...${address.slice(-4)}`;
        if (badgeEl) {
            badgeEl.classList.add('connected');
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
    
    const fromChain = parseInt(document.getElementById('fromChain').value);
    const toAddress = document.getElementById('toAddress').value;
    const amount = document.getElementById('amount').value;
    const toChain = fromChain === 1 ? 2 : 1;

    if (!bridges[fromChain]) {
        showAlert('Bridge contract not configured for this chain', 'error');
        return;
    }

    if (!signers[fromChain]) {
        showAlert('Not connected to this chain', 'error');
        return;
    }

    try {
        const transferBtn = document.getElementById('transferBtn');
        transferBtn.disabled = true;
        transferBtn.textContent = 'Processing Transaction...';

        const amountWei = ethers.parseEther(amount);
        const nonce = Date.now(); // Simple nonce generation

        const tx = await bridges[fromChain].lock(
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
    } catch (error) {
        console.error('Transfer error:', error);
        showAlert(`Transfer failed: ${error.message}`, 'error');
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

// Initialize on load
init();


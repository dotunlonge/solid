const hre = require("hardhat");

async function main() {
    const [deployer, user] = await hre.ethers.getSigners();
    
    console.log("Getting token addresses from .env or using defaults...");
    
    // You can set these in .env or pass as arguments
    const chain1Token = process.env.CHAIN1_TOKEN_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3";
    const chain2Token = process.env.CHAIN2_TOKEN_ADDRESS || "0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9";
    
    const chain = process.argv[2] || "1";
    const tokenAddress = chain === "1" ? chain1Token : chain2Token;
    const recipient = process.argv[3] || user.address;
    const amount = process.argv[4] || "1000"; // Default 1000 tokens
    
    console.log(`\n=== Faucet: Giving tokens on Chain ${chain} ===`);
    console.log("Token address:", tokenAddress);
    console.log("Recipient:", recipient);
    console.log("Amount:", amount, "tokens");
    
    const Token = await hre.ethers.getContractFactory("Token");
    const token = Token.attach(tokenAddress);
    
    // Get bridge address
    const bridgeAddress = await token.bridge();
    console.log("Bridge address:", bridgeAddress);
    
    // Transfer from bridge to user (bridge has the initial supply)
    const Bridge = await hre.ethers.getContractFactory("Bridge");
    const bridge = Bridge.attach(bridgeAddress);
    
    // We need to use the bridge's token balance to transfer
    // Actually, we need to mint new tokens or transfer from bridge
    // Let's check if we can use the deployer to mint (if they're the bridge owner)
    
    try {
        // Try to transfer from bridge's balance
        const tokenContract = await hre.ethers.getContractAt("Token", tokenAddress);
        
        // Check bridge balance
        const bridgeBalance = await tokenContract.balanceOf(bridgeAddress);
        console.log("Bridge balance:", hre.ethers.formatEther(bridgeBalance), "tokens");
        
        // We'll need to add a function to transfer from bridge, or mint directly
        // For now, let's use a workaround: if deployer is bridge owner, we can mint
        // Actually, the bridge can mint, so we need to call bridge.mint() but bridge doesn't have that
        
        // Better approach: Add a faucet function or transfer from bridge
        // For demo purposes, let's just log what needs to be done
        console.log("\n⚠️  Token contract doesn't have a public faucet.");
        console.log("Options:");
        console.log("1. Modify Token contract to add a faucet function");
        console.log("2. Use bridge to mint tokens (bridge needs mint function)");
        console.log("3. Transfer from bridge balance (bridge needs transfer function)");
        
        // For now, we'll create a simple workaround by deploying a faucet contract
        // or modifying the approach
        
    } catch (error) {
        console.error("Error:", error.message);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });


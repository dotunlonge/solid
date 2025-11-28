const hre = require("hardhat");

async function main() {
    const [deployer] = await hre.ethers.getSigners();
    console.log("Deploying contracts with account:", deployer.address);

    // Deploy Token
    const Token = await hre.ethers.getContractFactory("Token");
    const token = await Token.deploy(
        "Bridge Token Chain1",
        "BTC1",
        deployer.address // Temporary bridge address
    );
    await token.waitForDeployment();
    const tokenAddress = await token.getAddress();
    console.log("Token deployed to:", tokenAddress);

    // Deploy Bridge
    const Bridge = await hre.ethers.getContractFactory("Bridge");
    const bridge = await Bridge.deploy(tokenAddress, 1);
    await bridge.waitForDeployment();
    const bridgeAddress = await bridge.getAddress();
    console.log("Bridge deployed to:", bridgeAddress);

    // Update token's bridge address
    const tokenContract = await hre.ethers.getContractAt("Token", tokenAddress);
    await tokenContract.setBridge(bridgeAddress);
    console.log("Token bridge address updated");

    console.log("\n=== Chain 1 Deployment Complete ===");
    console.log("Token:", tokenAddress);
    console.log("Bridge:", bridgeAddress);
    console.log("\nUpdate your .env file with:");
    console.log(`CHAIN1_BRIDGE_ADDRESS=${bridgeAddress}`);
    console.log(`CHAIN1_TOKEN_ADDRESS=${tokenAddress}`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });


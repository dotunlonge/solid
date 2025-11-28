const hre = require("hardhat");

async function main() {
    const chain1Bridge = process.env.CHAIN1_BRIDGE_ADDRESS;
    const chain2Bridge = process.env.CHAIN2_BRIDGE_ADDRESS;

    if (!chain1Bridge || !chain2Bridge) {
        console.error("Please set CHAIN1_BRIDGE_ADDRESS and CHAIN2_BRIDGE_ADDRESS in .env");
        process.exit(1);
    }

    const Bridge = await hre.ethers.getContractFactory("Bridge");

    // Link chain1 to chain2
    console.log("Linking Chain 1 bridge to Chain 2 bridge...");
    const bridge1 = Bridge.attach(chain1Bridge);
    const tx1 = await bridge1.setOtherBridge(chain2Bridge);
    await tx1.wait();
    console.log("Chain 1 linked to Chain 2");

    // Link chain2 to chain1
    console.log("Linking Chain 2 bridge to Chain 1 bridge...");
    const [deployer] = await hre.ethers.getSigners();
    const bridge2 = Bridge.attach(chain2Bridge);
    const tx2 = await bridge2.setOtherBridge(chain1Bridge);
    await tx2.wait();
    console.log("Chain 2 linked to Chain 1");

    console.log("\n✅ Bridges successfully linked!");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });


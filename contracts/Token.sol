// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract Token is ERC20 {
    address public bridge;

    constructor(string memory name, string memory symbol, address _bridge) ERC20(name, symbol) {
        bridge = _bridge;
        // Mint initial supply to bridge
        _mint(_bridge, 1000000 * 10**decimals());
    }

    function setBridge(address _bridge) external {
        require(bridge == address(0) || msg.sender == bridge, "Unauthorized");
        bridge = _bridge;
    }

    modifier onlyBridge() {
        require(msg.sender == bridge, "Only bridge can call this");
        _;
    }

    function mint(address to, uint256 amount) external onlyBridge {
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external onlyBridge {
        _burn(from, amount);
    }

    // Faucet function for testing - allows anyone to get test tokens
    // Note: In production, this should have rate limiting
    function faucet(uint256 amount) external {
        require(amount > 0, "Amount must be greater than 0");
        require(amount <= 10000 * 10**decimals(), "Maximum 10000 tokens per request");
        _mint(msg.sender, amount);
    }
}


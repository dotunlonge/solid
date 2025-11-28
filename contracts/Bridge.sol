// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./Token.sol";

contract Bridge {
    Token public token;
    address public otherBridge;
    uint256 public chainId;
    address public relayer;
    
    mapping(bytes32 => bool) public processedNonces;
    
    event Lock(
        address indexed from,
        address indexed to,
        uint256 amount,
        uint256 nonce,
        uint256 targetChainId
    );
    
    event Unlock(
        address indexed to,
        uint256 amount,
        uint256 nonce
    );

    constructor(address _token, uint256 _chainId) {
        token = Token(_token);
        chainId = _chainId;
        relayer = msg.sender;
    }

    function setOtherBridge(address _otherBridge) external {
        require(otherBridge == address(0), "Other bridge already set");
        require(_otherBridge != address(0), "Invalid bridge address");
        otherBridge = _otherBridge;
    }

    function setRelayer(address _relayer) external {
        require(msg.sender == relayer, "Only current relayer can set new relayer");
        relayer = _relayer;
    }

    function lock(address to, uint256 amount, uint256 targetChainId, uint256 nonce) external {
        require(targetChainId != chainId, "Cannot lock to same chain");
        require(amount > 0, "Amount must be greater than 0");
        require(to != address(0), "Invalid recipient address");
        
        // Burn tokens on this chain
        token.burn(msg.sender, amount);
        
        emit Lock(msg.sender, to, amount, nonce, targetChainId);
    }

    function unlock(
        address to,
        uint256 amount,
        uint256 nonce,
        bytes32 txHash
    ) external {
        require(msg.sender == relayer, "Only relayer can unlock");
        require(!processedNonces[txHash], "Transaction already processed");
        require(to != address(0), "Invalid recipient address");
        require(amount > 0, "Amount must be greater than 0");
        
        processedNonces[txHash] = true;
        
        // Mint tokens on this chain
        token.mint(to, amount);
        
        emit Unlock(to, amount, nonce);
    }

    function getBalance(address account) external view returns (uint256) {
        return token.balanceOf(account);
    }
}


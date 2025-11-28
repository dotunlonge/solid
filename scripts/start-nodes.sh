#!/bin/bash

# Start two Hardhat nodes for cross-chain bridge demo
# Chain 1 on port 8545, Chain 2 on port 8546

echo "Starting Hardhat nodes for cross-chain bridge..."
echo ""
echo "Chain 1 will run on: http://localhost:8545"
echo "Chain 2 will run on: http://localhost:8546"
echo ""
echo "Press Ctrl+C to stop both nodes"
echo ""

# Start Chain 1 node in background
echo "Starting Chain 1 node..."
npx hardhat node --port 8545 > chain1.log 2>&1 &
CHAIN1_PID=$!

# Wait a bit for Chain 1 to start
sleep 3

# Start Chain 2 node in background
echo "Starting Chain 2 node..."
npx hardhat node --port 8546 > chain2.log 2>&1 &
CHAIN2_PID=$!

# Wait a bit for Chain 2 to start
sleep 3

echo ""
echo "✅ Both nodes started!"
echo "Chain 1 PID: $CHAIN1_PID"
echo "Chain 2 PID: $CHAIN2_PID"
echo ""
echo "Logs:"
echo "  Chain 1: tail -f chain1.log"
echo "  Chain 2: tail -f chain2.log"
echo ""
echo "To stop: kill $CHAIN1_PID $CHAIN2_PID"
echo ""

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "Stopping nodes..."
    kill $CHAIN1_PID $CHAIN2_PID 2>/dev/null
    echo "Nodes stopped."
    exit 0
}

# Trap Ctrl+C
trap cleanup SIGINT SIGTERM

# Wait for user interrupt
wait


const { spawn } = require('child_process');

console.log('Starting Hardhat nodes for cross-chain bridge...\n');
console.log('Chain 1 will run on: http://localhost:8545');
console.log('Chain 2 will run on: http://localhost:8546\n');
console.log('Press Ctrl+C to stop both nodes\n');

let chain1, chain2;

// Start Chain 1
console.log('Starting Chain 1 node...');
chain1 = spawn('npx', ['hardhat', 'node', '--port', '8545', '--hostname', '0.0.0.0'], {
    stdio: 'inherit',
    shell: true,
    detached: false
});

chain1.on('error', (error) => {
    console.error('Chain 1 error:', error);
});

// Wait a bit then start Chain 2
setTimeout(() => {
    console.log('\nStarting Chain 2 node...');
    chain2 = spawn('npx', ['hardhat', 'node', '--port', '8546', '--hostname', '0.0.0.0'], {
        stdio: 'inherit',
        shell: true,
        detached: false
    });

    chain2.on('error', (error) => {
        console.error('Chain 2 error:', error);
    });

    console.log('\n✅ Both nodes started successfully!');
    console.log('Chain 1: http://localhost:8545');
    console.log('Chain 2: http://localhost:8546\n');
}, 3000);

// Cleanup function
function cleanup() {
    console.log('\n\nStopping nodes...');
    if (chain1) {
        chain1.kill('SIGTERM');
    }
    if (chain2) {
        chain2.kill('SIGTERM');
    }
    setTimeout(() => {
        process.exit(0);
    }, 1000);
}

// Handle exit signals
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);

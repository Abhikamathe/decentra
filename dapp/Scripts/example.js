const { ethers } = require('ethers');
const PostContract = require('../artifacts/contracts/PostContract.sol/PostContract.json');

// Contract setup
const POST_CONTRACT_ADDRESS = '0x7a2088a1bFc9d81c55368AE168C2C02570cB814F';
const provider = new ethers.providers.JsonRpcProvider("http://localhost:8545");
const contract = new ethers.Contract(POST_CONTRACT_ADDRESS, PostContract.abi, provider);

async function printAllHashes() {
    try {
        const posts = await contract.getAllPosts();
        console.log(`Total Posts Found: ${posts.length}`);
        console.log('\nAll IPFS Hashes in Array:');
        console.log('------------------------');
        
        if (posts.length === 0) {
            console.log('No posts found in the array');
        } else {
            posts.forEach((post, index) => {
                console.log(`[${index}] Hash: ${post.contentHash}`);
            });
        }
    } catch (error) {
        console.error('Error fetching posts array:', error);
    }
}

// Execute the function
printAllHashes()
    .then(() => process.exit(0))
    .catch(error => {
        console.error('Error:', error);
        process.exit(1);
    });
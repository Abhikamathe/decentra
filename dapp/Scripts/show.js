const { ethers } = require("ethers");
const authABI = require("./authABI.json"); // Ensure this is the full ABI

async function main() {
    try {
        const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545/");
        const contractAddress = "0x4A679253410272dd5232B3Ff7cF5dbB88f295319"; // Replace this with your contract address

        console.log("Checking contract at address:", contractAddress);

        const code = await provider.getCode(contractAddress);
        if (code === "0x") {
            console.log("No contract found at this address.");
            return;
        }

        console.log("Contract exists at this address. Proceeding.");

        const contract = new ethers.Contract(contractAddress, authABI, provider);

        // Get the number of users
        const userCount = await contract.getUserCount();
        console.log("User Count:", userCount.toString());

        if (userCount == 0) {
            console.log("No users are registered yet.");
            return;
        }

        // Fetch all registered users
        const allUsers = await contract.getAllUsers();
        console.log("Registered Users:", allUsers);

        for (let i = 0; i < allUsers.length; i++) {
            const user = allUsers[i];

            console.log(`User ${i + 1} details:`);
            console.log("Username:", user.username);
            console.log("Email:", user.email);
            console.log("User Address:", user.userAddress);
        }
    } catch (error) {
        console.error("Error:", error);
    }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
        console.error(error);
        process.exit(1);
    });

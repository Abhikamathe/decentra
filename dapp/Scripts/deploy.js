const { ethers } = require("hardhat");
const fs = require('fs');
const path = require('path');

async function main() {
  try {
    const AuthProfile = await ethers.getContractFactory("AuthProfile");
    console.log("Deploying AuthProfile contract...");
    const authProfile = await AuthProfile.deploy();
    await authProfile.deploymentTransaction().wait(); // ethers.js v6 syntax
    console.log("AuthProfile contract deployed to:", authProfile.target); // ethers.js v6 syntax

    const addresses = {
      authProfile: authProfile.target, // Use authProfile.target
    };

    const addressesFilePath = path.join(__dirname, '..', 'contract-addresses.json'); // Correct path
    fs.writeFileSync(addressesFilePath, JSON.stringify(addresses, null, 2));

    console.log("AuthProfile contract address saved to contract-addresses.json");

  } catch (error) {
    console.error("Error deploying AuthProfile:", error);
    process.exitCode = 1; // Set exit code for error
  }
}

main().catch((error) => {
  console.error("Error in main:", error);
  process.exitCode = 1; // Set exit code for error
});
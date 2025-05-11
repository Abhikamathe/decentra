const { ethers } = require("hardhat");
const fs = require('fs');
const path = require('path');

async function main() {
  try {
    // Read AuthProfile contract address
    const addressesFilePath = path.join(__dirname, '..', 'contract-addresses.json');
    const addresses = JSON.parse(fs.readFileSync(addressesFilePath, 'utf8'));
    const authProfileAddress = addresses.authProfile;

    if (!authProfileAddress) {
      throw new Error("AuthProfile contract address not found. Deploy AuthProfile first.");
    }

    // Deploy PostContract
    const PostContract = await ethers.getContractFactory("PostContract");
    const postContract = await PostContract.deploy(authProfileAddress);

    await postContract.deploymentTransaction().wait();

    console.log("PostContract deployed to:", postContract.target);

    // Save the contract address
    const postAddresses = {
      postContract: postContract.target
    };

    const postAddressesFilePath = path.join(__dirname, '..', 'post-contract-addresses.json');
    fs.writeFileSync(postAddressesFilePath, JSON.stringify(postAddresses, null, 2));

    console.log("PostContract address saved to post-contract-addresses.json");

  } catch (error) {
    console.error("Error deploying PostContract:", error);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Error in main:", error);
  process.exitCode = 1;
});
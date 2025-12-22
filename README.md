# Vault Identity Recovery: CipherRecover

CipherRecover is an innovative solution for securely recovering your digital assets' private keys through a multi-dimensional encrypted social circle. At its core, this project leverages **Zama's Fully Homomorphic Encryption (FHE) technology**, enabling a privacy-preserving mechanism that guarantees your social circle remains confidential while facilitating secure recovery. 

## The Challenge of Identity Recovery

In an increasingly digital world, the loss of private keys poses a significant threat to personal and organizational assets. Users often face the dilemma of needing to share personal connections to reclaim lost keys, risking exposure of their social network. The challenge lies in ensuring the recovery process is both secure and private, without compromising the trust between individuals involved.

## The FHE Solution

CipherRecover addresses this challenge head-on by utilizing Zama's open-source libraries, specifically designed for confidential computing. By implementing **Concrete** and **TFHE-rs**, CipherRecover offers a method for encrypted verification of relationships, allowing users to securely leverage their social circles for key recovery. This revolutionary approach ensures that users can recover their keys without ever exposing sensitive information about their trusted contacts.

## Core Functionalities

- **Encrypted Relationship Verification:** Securely verify the relationships critical to your identity recovery without revealing identities.
- **Weighted Homomorphic Aggregation:** Leverage mathematically aggregated relationships to strengthen recovery requests without exposing individual connections.
- **Secure Recovery Pathways:** Create a safe and encrypted link for recovery requests, ensuring only verified parties can fulfill requests.
- **Privacy Backup Mechanisms:** Ensure a robust and confidential backup of your identity recovery process, providing peace of mind.

## Technology Stack

CipherRecover is built with the following technologies:

- **Zama FHE SDK** (Concrete, TFHE-rs)
- **Node.js**
- **Hardhat/Foundry**
- **Solidity** for smart contract development

## Project Structure

Here’s a look at the project’s directory structure:
CipherRecover/
├── contracts/
│   └── CipherRecover.sol
├── scripts/
│   ├── deploy.js
│   └── recover.js
├── test/
│   ├── recover.test.js
│   └── relationship.test.js
├── package.json
├── hardhat.config.js
└── README.md

## Installation Instructions

To get started with CipherRecover, ensure you have Node.js installed on your machine. Follow these steps:

1. Navigate to the project directory.
2. Install necessary dependencies:bash
   npm install

This will install the Zama FHE libraries along with other required packages. 

**Note:** Please refrain from using `git clone` or any URLs to source the project files.

## Building and Running CipherRecover

After installation, you can build and run the CipherRecover application by using the following commands:

### Compile the Smart Contractsbash
npx hardhat compile

### Run Tests
To ensure everything is functioning correctly, execute the tests:bash
npx hardhat test

### Deploy the Smart Contract
Deploy the CipherRecover contract to your local network:bash
npx hardhat run scripts/deploy.js --network localhost

### Execute Recovery Script
To test the recovery process, run:bash
npx hardhat run scripts/recover.js --network localhost

## Example Code Snippet

Here’s an example demonstrating how to initiate a recovery request using the CipherRecover contract:solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./CipherRecover.sol";

contract RecoveryExample {
    CipherRecover recoveryContract;

    constructor(address _recoveryAddress) {
        recoveryContract = CipherRecover(_recoveryAddress);
    }

    function requestRecovery(string memory encryptedData) public {
        // Call to the recovery contract to initiate a recovery process
        recoveryContract.initiateRecovery(encryptedData);
    }
}

This code snippet illustrates how to set up a recovery request using the main contract. The `encryptedData` parameter represents the encrypted information being sent to the recovery contract.

## Acknowledgements

**Powered by Zama**: We extend our gratitude to the Zama team for their pioneering work in the field of fully homomorphic encryption. Their open-source tools have made it possible to create secure and confidential applications on the blockchain, allowing us to enhance user privacy and security in identity recovery processes. Thank you for enabling us to build innovative solutions in this evolving landscape.
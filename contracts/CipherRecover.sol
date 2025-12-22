pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract CipherRecover is ZamaEthereumConfig {
    
    // Structure to store recovery data
    struct RecoveryData {
        string identifier;              
        euint32 encryptedKey;           
        uint256 weight;                 
        address creator;                
        uint256 timestamp;              
        bool isRecovered;               
    }
    
    // Mapping to store recovery data by identifier
    mapping(string => RecoveryData) public recoveryData;
    
    // Array to store all recovery identifiers
    string[] public recoveryIds;
    
    // Events for recovery creation and key recovery
    event RecoveryCreated(string indexed recoveryId, address indexed creator);
    event KeyRecovered(string indexed recoveryId, uint32 recoveredKey);
    
    constructor() ZamaEthereumConfig() {
    }
    
    // Function to create a new recovery entry
    function createRecovery(
        string calldata recoveryId,
        string calldata identifier,
        externalEuint32 encryptedKey,
        bytes calldata inputProof,
        uint256 weight
    ) external {
        require(bytes(recoveryData[recoveryId].identifier).length == 0, "Recovery already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedKey, inputProof)), "Invalid encrypted input");
        
        recoveryData[recoveryId] = RecoveryData({
            identifier: identifier,
            encryptedKey: FHE.fromExternal(encryptedKey, inputProof),
            weight: weight,
            creator: msg.sender,
            timestamp: block.timestamp,
            isRecovered: false
        });
        
        FHE.allowThis(recoveryData[recoveryId].encryptedKey);
        FHE.makePubliclyDecryptable(recoveryData[recoveryId].encryptedKey);
        
        recoveryIds.push(recoveryId);
        
        emit RecoveryCreated(recoveryId, msg.sender);
    }
    
    // Function to recover the encrypted key
    function recoverKey(
        string calldata recoveryId, 
        bytes memory abiEncodedClearKey,
        bytes memory decryptionProof
    ) external {
        require(bytes(recoveryData[recoveryId].identifier).length > 0, "Recovery does not exist");
        require(!recoveryData[recoveryId].isRecovered, "Key already recovered");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(recoveryData[recoveryId].encryptedKey);
        
        FHE.checkSignatures(cts, abiEncodedClearKey, decryptionProof);
        
        uint32 decodedKey = abi.decode(abiEncodedClearKey, (uint32));
        
        recoveryData[recoveryId].isRecovered = true;
        
        emit KeyRecovered(recoveryId, decodedKey);
    }
    
    // Function to get the encrypted key for a recovery entry
    function getEncryptedKey(string calldata recoveryId) external view returns (euint32) {
        require(bytes(recoveryData[recoveryId].identifier).length > 0, "Recovery does not exist");
        return recoveryData[recoveryId].encryptedKey;
    }
    
    // Function to get recovery data for a specific identifier
    function getRecoveryData(string calldata recoveryId) external view returns (
        string memory identifier,
        uint256 weight,
        address creator,
        uint256 timestamp,
        bool isRecovered
    ) {
        require(bytes(recoveryData[recoveryId].identifier).length > 0, "Recovery does not exist");
        RecoveryData storage data = recoveryData[recoveryId];
        
        return (
            data.identifier,
            data.weight,
            data.creator,
            data.timestamp,
            data.isRecovered
        );
    }
    
    // Function to get all recovery identifiers
    function getAllRecoveryIds() external view returns (string[] memory) {
        return recoveryIds;
    }
    
    // Function to check if the contract is available
    function isAvailable() public pure returns (bool) {
        return true;
    }
}
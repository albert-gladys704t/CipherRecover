import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface RecoveryRequest {
  id: string;
  name: string;
  encryptedValue: string;
  publicValue1: number;
  publicValue2: number;
  description: string;
  creator: string;
  timestamp: number;
  isVerified: boolean;
  decryptedValue: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<RecoveryRequest[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingRequest, setCreatingRequest] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending" as const, 
    message: "" 
  });
  const [newRequestData, setNewRequestData] = useState({ name: "", value: "", description: "" });
  const [selectedRequest, setSelectedRequest] = useState<RecoveryRequest | null>(null);
  const [decryptedValue, setDecryptedValue] = useState<number | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [activeStep, setActiveStep] = useState(1);
  const [userHistory, setUserHistory] = useState<any[]>([]);
  const [showFAQ, setShowFAQ] = useState(false);
  const [stats, setStats] = useState({ total: 0, verified: 0, pending: 0, averageTime: 0 });

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting} = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized || fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('FHEVM init failed:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Load failed:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setRequests([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const requestsList: RecoveryRequest[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          requestsList.push({
            id: businessId,
            name: businessData.name,
            encryptedValue: businessId,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            description: businessData.description,
            creator: businessData.creator,
            timestamp: Number(businessData.timestamp),
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0
          });
        } catch (e) {
          console.error('Error loading data:', e);
        }
      }
      
      setRequests(requestsList);
      updateStats(requestsList);
      updateUserHistory();
    } catch (e) {
      console.error('Blockchain load error:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setRequests([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const updateStats = (data: RecoveryRequest[]) => {
    const total = data.length;
    const verified = data.filter(r => r.isVerified).length;
    const pending = total - verified;
    const avgTime = total > 0 ? data.reduce((sum, r) => sum + (Date.now()/1000 - r.timestamp), 0) / total : 0;
    setStats({ total, verified, pending, averageTime: avgTime });
  };

  const updateUserHistory = () => {
    const history = JSON.parse(localStorage.getItem('vaultHistory') || '[]');
    setUserHistory(history.slice(-5));
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM initializing" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createRequest = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingRequest(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating with FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("No contract");
      
      const numericValue = parseInt(newRequestData.value) || 0;
      const businessId = `recovery-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, numericValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newRequestData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        1,
        0,
        newRequestData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting confirmation..." });
      await tx.wait();
      
      const history = JSON.parse(localStorage.getItem('vaultHistory') || '[]');
      history.push({
        action: 'create',
        id: businessId,
        name: newRequestData.name,
        timestamp: Date.now()
      });
      localStorage.setItem('vaultHistory', JSON.stringify(history));
      updateUserHistory();
      
      setTransactionStatus({ visible: true, status: "success", message: "Request created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewRequestData({ name: "", value: "", description: "" });
      setActiveStep(2);
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Creation failed: " + (e.message || "Unknown");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingRequest(false); 
    }
  };

  const handleDecryptClick = async (businessId: string) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(businessId);
  };

  const decryptData = async (businessId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(businessId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        setDecryptedValue(storedValue);
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(businessId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      const history = JSON.parse(localStorage.getItem('vaultHistory') || '[]');
      history.push({
        action: 'decrypt',
        id: businessId,
        value: clearValue,
        timestamp: Date.now()
      });
      localStorage.setItem('vaultHistory', JSON.stringify(history));
      updateUserHistory();
      
      await loadData();
      
      setTransactionStatus({ visible: true, status: "success", message: "Decrypted successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      setDecryptedValue(Number(clearValue));
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed: " + (e.message || "Unknown") 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const handleCheckAvailable = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) throw new Error("No contract");
      const isAvail = await contract.isAvailable();
      setTransactionStatus({ 
        visible: true, 
        status: "success", 
        message: `Contract available: ${isAvail}` 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
    } catch (e) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Check failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  const renderStepWizard = () => {
    return (
      <div className="step-wizard">
        <div className={`step ${activeStep >= 1 ? 'active' : ''}`} onClick={() => setActiveStep(1)}>
          <div className="step-number">1</div>
          <div className="step-content">
            <h4>Connect</h4>
            <p>Wallet Connection</p>
          </div>
        </div>
        <div className="step-arrow">→</div>
        <div className={`step ${activeStep >= 2 ? 'active' : ''}`} onClick={() => setActiveStep(2)}>
          <div className="step-number">2</div>
          <div className="step-content">
            <h4>Encrypt</h4>
            <p>FHE Data Encryption</p>
          </div>
        </div>
        <div className="step-arrow">→</div>
        <div className={`step ${activeStep >= 3 ? 'active' : ''}`} onClick={() => setActiveStep(3)}>
          <div className="step-number">3</div>
          <div className="step-content">
            <h4>Store</h4>
            <p>On-chain Storage</p>
          </div>
        </div>
        <div className="step-arrow">→</div>
        <div className={`step ${activeStep >= 4 ? 'active' : ''}`} onClick={() => setActiveStep(4)}>
          <div className="step-number">4</div>
          <div className="step-content">
            <h4>Recover</h4>
            <p>Social Recovery</p>
          </div>
        </div>
      </div>
    );
  };

  const renderStats = () => {
    return (
      <div className="stats-panels">
        <div className="stat-panel">
          <div className="stat-icon">📊</div>
          <div className="stat-details">
            <h3>Total Requests</h3>
            <div className="stat-value">{stats.total}</div>
          </div>
        </div>
        <div className="stat-panel">
          <div className="stat-icon">✅</div>
          <div className="stat-details">
            <h3>Verified</h3>
            <div className="stat-value">{stats.verified}</div>
          </div>
        </div>
        <div className="stat-panel">
          <div className="stat-icon">⏱️</div>
          <div className="stat-details">
            <h3>Avg Time</h3>
            <div className="stat-value">{stats.averageTime.toFixed(1)}s</div>
          </div>
        </div>
        <div className="stat-panel">
          <div className="stat-icon">🔒</div>
          <div className="stat-details">
            <h3>Pending</h3>
            <div className="stat-value">{stats.pending}</div>
          </div>
        </div>
      </div>
    );
  };

  const renderUserHistory = () => {
    if (userHistory.length === 0) return null;
    
    return (
      <div className="history-section">
        <h3>Recent Activity</h3>
        <div className="history-list">
          {userHistory.map((item, index) => (
            <div className="history-item" key={index}>
              <div className="history-icon">{item.action === 'create' ? '➕' : '🔓'}</div>
              <div className="history-content">
                <div className="history-action">{item.action === 'create' ? 'Created' : 'Decrypted'}</div>
                <div className="history-id">{item.id.substring(0, 8)}...</div>
                <div className="history-time">{new Date(item.timestamp).toLocaleTimeString()}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderFAQ = () => {
    if (!showFAQ) return null;
    
    return (
      <div className="faq-section">
        <h3>FAQ</h3>
        <div className="faq-item">
          <div className="faq-question">What is FHE?</div>
          <div className="faq-answer">Fully Homomorphic Encryption allows computation on encrypted data.</div>
        </div>
        <div className="faq-item">
          <div className="faq-question">How does recovery work?</div>
          <div className="faq-answer">Social circle members provide encrypted shares for recovery.</div>
        </div>
        <div className="faq-item">
          <div className="faq-question">Is my data private?</div>
          <div className="faq-answer">Yes, all sensitive data remains encrypted with FHE.</div>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner"></div>
      <p>Loading Vault Identity Recovery...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>Vault Identity Recovery</h1>
          <p>FHE-Powered Social Recovery</p>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={handleCheckAvailable} 
            className="check-btn"
          >
            Check Contract
          </button>
          <button 
            onClick={handleCreateClick} 
            className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
            title={!isConnected ? "Connect wallet" : !isInitialized ? "FHEVM initializing" : ""}
          >
            + New Recovery
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      <div className="main-content">
        <div className="left-panel">
          {renderStepWizard()}
          
          <div className="panel-section">
            <h2>Recovery Statistics</h2>
            {renderStats()}
          </div>
          
          {renderUserHistory()}
          
          <div className="panel-section">
            <button 
              className="faq-toggle"
              onClick={() => setShowFAQ(!showFAQ)}
            >
              {showFAQ ? 'Hide FAQ' : 'Show FAQ'}
            </button>
            {renderFAQ()}
          </div>
        </div>
        
        <div className="right-panel">
          <div className="panel-section">
            <div className="section-header">
              <h2>Active Recovery Requests</h2>
              <div className="header-actions">
                <button 
                  onClick={loadData} 
                  className="refresh-btn" 
                  disabled={isRefreshing}
                >
                  {isRefreshing ? "Refreshing..." : "Refresh"}
                </button>
              </div>
            </div>
            
            <div className="requests-list">
              {requests.length === 0 ? (
                <div className="no-requests">
                  <p>No recovery requests found</p>
                  <button 
                    className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                    onClick={handleCreateClick}
                    title={!isConnected ? "Connect wallet" : !isInitialized ? "FHEVM initializing" : ""}
                  >
                    {!isConnected ? "Connect Wallet" : "Create First Request"}
                  </button>
                </div>
              ) : requests.map((request, index) => (
                <div 
                  className={`request-item ${selectedRequest?.id === request.id ? "selected" : ""} ${request.isVerified ? "verified" : ""}`} 
                  key={index}
                  onClick={() => { 
                    setSelectedRequest(request); 
                    if (request.isVerified) setDecryptedValue(request.decryptedValue);
                    else setDecryptedValue(null);
                  }}
                >
                  <div className="request-title">{request.name}</div>
                  <div className="request-meta">
                    <span>ID: {request.id.substring(0, 8)}...</span>
                    <span>Created: {new Date(request.timestamp * 1000).toLocaleDateString()}</span>
                  </div>
                  <div className="request-status">
                    Status: {request.isVerified ? "✅ Verified" : "🔒 Encrypted"}
                    {request.isVerified && request.decryptedValue && (
                      <span className="verified-value">Value: {request.decryptedValue}</span>
                    )}
                  </div>
                  <div className="request-creator">Creator: {request.creator.substring(0, 6)}...{request.creator.substring(38)}</div>
                </div>
              ))}
            </div>
          </div>
          
          {selectedRequest && (
            <div className="detail-panel">
              <div className="detail-header">
                <h3>Request Details</h3>
                <button onClick={() => setSelectedRequest(null)} className="close-detail">&times;</button>
              </div>
              
              <div className="detail-content">
                <div className="detail-row">
                  <span>Name:</span>
                  <strong>{selectedRequest.name}</strong>
                </div>
                <div className="detail-row">
                  <span>Description:</span>
                  <strong>{selectedRequest.description}</strong>
                </div>
                <div className="detail-row">
                  <span>Public Value:</span>
                  <strong>{selectedRequest.publicValue1}</strong>
                </div>
                <div className="detail-row">
                  <span>Encrypted Value:</span>
                  <strong>{selectedRequest.isVerified ? selectedRequest.decryptedValue : "🔒 FHE Encrypted"}</strong>
                </div>
                <div className="detail-row">
                  <span>Creator:</span>
                  <strong>{selectedRequest.creator.substring(0, 6)}...{selectedRequest.creator.substring(38)}</strong>
                </div>
                <div className="detail-row">
                  <span>Created:</span>
                  <strong>{new Date(selectedRequest.timestamp * 1000).toLocaleString()}</strong>
                </div>
                
                <div className="detail-actions">
                  {!isConnected ? (
                    <button 
                      className="decrypt-btn disabled"
                      title="Connect wallet to decrypt"
                    >
                      🔐 Connect to Decrypt
                    </button>
                  ) : !isInitialized ? (
                    <button 
                      className="decrypt-btn disabled"
                      title="FHEVM initializing"
                    >
                      ⏳ Initializing...
                    </button>
                  ) : (
                    <button 
                      className={`decrypt-btn ${(selectedRequest.isVerified || decryptedValue !== null) ? 'decrypted' : ''}`}
                      onClick={() => handleDecryptClick(selectedRequest.id)}
                      disabled={isDecrypting || fheIsDecrypting}
                    >
                      {isDecrypting || fheIsDecrypting ? "🔓 Decrypting..." : 
                       selectedRequest.isVerified ? "✅ Verified" : 
                       decryptedValue !== null ? "🔄 Re-verify" : 
                       "🔓 Verify Decryption"}
                    </button>
                  )}
                </div>
                
                {decryptedValue !== null && (
                  <div className="decrypted-section">
                    <div className="decrypted-value">
                      <span>Decrypted Value:</span>
                      <strong>{decryptedValue}</strong>
                    </div>
                    <div className="decryption-info">
                      <div className="info-icon">🔐</div>
                      <div>
                        <strong>FHE Decryption Complete</strong>
                        <p>Value decrypted using homomorphic encryption and verified on-chain.</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="create-modal">
            <div className="modal-header">
              <h2>New Recovery Request</h2>
              <button onClick={() => setShowCreateModal(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="fhe-notice">
                <strong>FHE 🔐 Encryption</strong>
                <p>Recovery value will be encrypted with FHE (Integer only)</p>
              </div>
              
              <div className="form-group">
                <label>Request Name *</label>
                <input 
                  type="text" 
                  value={newRequestData.name} 
                  onChange={(e) => setNewRequestData({...newRequestData, name: e.target.value})} 
                  placeholder="Enter request name..." 
                />
              </div>
              
              <div className="form-group">
                <label>Recovery Value (Integer) *</label>
                <input 
                  type="number" 
                  value={newRequestData.value} 
                  onChange={(e) => setNewRequestData({...newRequestData, value: e.target.value})} 
                  placeholder="Enter integer value..." 
                  step="1"
                  min="0"
                />
                <div className="data-label">FHE Encrypted Integer</div>
              </div>
              
              <div className="form-group">
                <label>Description *</label>
                <input 
                  type="text" 
                  value={newRequestData.description} 
                  onChange={(e) => setNewRequestData({...newRequestData, description: e.target.value})} 
                  placeholder="Enter description..." 
                />
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowCreateModal(false)} className="cancel-btn">Cancel</button>
              <button 
                onClick={createRequest} 
                disabled={creatingRequest || isEncrypting || !newRequestData.name || !newRequestData.value || !newRequestData.description} 
                className="submit-btn"
              >
                {creatingRequest || isEncrypting ? "Encrypting..." : "Create Request"}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
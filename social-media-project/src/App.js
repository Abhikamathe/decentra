import React, { useState, useEffect } from 'react'; 
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ipfsService } from './services/ipfsService';
import SignupPage from './components/Auth/SignupPage';
import LoginPage from './components/Auth/LoginPage';
import ProfilePage from './components/Auth/Profile';
import Feed from './components/Auth/Feed'; 
import CryptoJS from "crypto-js"; // Add this import

function App() {
    const [connectedAccount, setConnectedAccount] = useState(null);

    useEffect(() => {
        checkWalletConnection();
    }, []);

    // Disable keyboard shortcuts, inspect, and copy-paste
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Disable F12, Ctrl+Shift+I/J/C/U, Ctrl+U, Ctrl+S, Ctrl+P, Ctrl+Shift+C, Ctrl+Shift+J, Ctrl+Shift+K, Ctrl+Shift+S, Ctrl+Shift+P
            if (
                e.key === "F12" ||
                (e.ctrlKey && e.shiftKey && ["I", "J", "C", "K", "S", "P"].includes(e.key.toUpperCase())) ||
                (e.ctrlKey && ["U", "S", "P"].includes(e.key.toUpperCase()))
            ) {
                e.preventDefault();
                e.stopPropagation();
                return false;
            }
        };

        const handleContextMenu = (e) => {
            e.preventDefault();
        };

        const handleCopy = (e) => {
            e.preventDefault();
        };

        const handlePaste = (e) => {
            e.preventDefault();
        };

        const handleCut = (e) => {
            e.preventDefault();
        };

        window.addEventListener("keydown", handleKeyDown, true);
        window.addEventListener("contextmenu", handleContextMenu, true);
        window.addEventListener("copy", handleCopy, true);
        window.addEventListener("paste", handlePaste, true);
        window.addEventListener("cut", handleCut, true);

        return () => {
            window.removeEventListener("keydown", handleKeyDown, true);
            window.removeEventListener("contextmenu", handleContextMenu, true);
            window.removeEventListener("copy", handleCopy, true);
            window.removeEventListener("paste", handlePaste, true);
            window.removeEventListener("cut", handleCut, true);
        };
    }, []);

    // Generate a user-specific encryption key (SHA256 of wallet address)
    const getUserKey = (address) => {
        if (!address) return null;
        return CryptoJS.SHA256(address).toString();
    };

    // Clear browser console logs every 5 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            if (window.console && window.console.clear) {
                window.console.clear();
            }
        }, 1000); // 5000 ms = 5 seconds
        return () => clearInterval(interval);
    }, []);

    const hashData = (data) => {
        return data;
    };
    
    const checkWalletConnection = async () => {
        if (window.ethereum) {
            try {
                const accounts = await window.ethereum.request({ method: 'eth_accounts' });
                if (accounts.length > 0) {
                    setConnectedAccount(accounts[0]);
                }
            } catch (error) {
                console.error("Error checking wallet connection:", error);
            }
        } else {
            console.log('Please install MetaMask!');
        }
    };

    const connectWallet = async () => {
        if (window.ethereum) {
            try {
                await window.ethereum.request({ method: 'eth_requestAccounts' });
                const accounts = await window.ethereum.request({ method: 'eth_accounts' });
                setConnectedAccount(accounts[0]);
            } catch (error) {
                console.error("Error connecting wallet:", error);
            }
        } else {
            console.log('Please install MetaMask!');
        }
    };

    const userKey = getUserKey(connectedAccount);

    return (
        <Router>
            <div className="App">
                <Routes>
                    <Route path="/" element={connectedAccount ? <Navigate to="/profile" /> : <Navigate to="/signup" />} />
                    <Route path="/signup" element={<SignupPage connectedAccount={connectedAccount} hashFunction={hashData} userKey={userKey} />} />
                    <Route path="/profile" element={<ProfilePage connectedAccount={connectedAccount} hashFunction={hashData} userKey={userKey} />} />
                    <Route path="/login" element={<LoginPage connectedAccount={connectedAccount} hashFunction={hashData} userKey={userKey} />} />
                    <Route path="/feed" element={<Feed connectedAccount={connectedAccount} hashFunction={hashData} userKey={userKey} />} />
                </Routes>
            </div>
        </Router>
    );
}
export default App;

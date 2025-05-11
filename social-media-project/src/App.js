import React, { useState, useEffect } from 'react'; 
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ipfsService } from './services/ipfsService';
import SignupPage from './components/Auth/SignupPage';
import LoginPage from './components/Auth/LoginPage';
import ProfilePage from './components/Auth/Profile';
import Feed from './components/Auth/Feed'; 

function App() {
    const [connectedAccount, setConnectedAccount] = useState(null);

    useEffect(() => {
        checkWalletConnection();
    }, []);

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

    return (
        <Router>
            <div className="App">
                
                <Routes>
                    <Route path="/" element={connectedAccount ? <Navigate to="/profile" /> : <Navigate to="/signup" />} />
                    <Route path="/signup" element={<SignupPage connectedAccount={connectedAccount} />} />
                    <Route path="/profile" element={<ProfilePage connectedAccount={connectedAccount} />} />
                    <Route path="/login" element={<LoginPage connectedAccount={connectedAccount} />} />
                    <Route path="/feed" element={<Feed connectedAccount={connectedAccount} />} />
                </Routes>
            </div>
        </Router>
    );
}
export default App;

import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { JsonRpcProvider } from '@ethersproject/providers';
import AuthABI from './AuthProfileABI.json';
import './Login.css';
import logo from './logo.png';
import loginimage from './login-illustration.png';
import { useNavigate } from 'react-router-dom';

const LoginPage = ({ connectedAccount }) => {
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [errorMessage, setErrorMessage] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const contractAddress = '0x5FbDB2315678afecb367f032d93F642f64180aa3';
    const providerUrl = "http://127.0.0.1:8545";
    const [contract, setContract] = useState(null);
    const [signer, setSigner] = useState(null);
    const [isLoggingIn, setIsLoggingIn] = useState(false);

    useEffect(() => {
        let provider;

        const initializeContract = async () => {
            if (!connectedAccount) return;

            try {
                provider = new JsonRpcProvider(providerUrl);
                const signer = provider.getSigner(connectedAccount);
                setSigner(signer);

                const contractInstance = new ethers.Contract(contractAddress, AuthABI, signer);
                setContract(contractInstance);

            } catch (error) {
                console.error("Error initializing contract:", error);
                setErrorMessage("Error initializing contract: " + error.message);
            }
        };

        initializeContract();

        return () => {
            if (provider && provider.close) {
                provider.close();
            }
        };

    }, [connectedAccount, contractAddress, providerUrl]);

    const handleLogin = async (event) => {
        event.preventDefault();
        setErrorMessage(null);
        setSuccessMessage(null);

        if (!username || !email) {
            setErrorMessage('Please fill in all fields.');
            return;
        }

        if (isLoggingIn) return;
        setIsLoggingIn(true);

        if (!contract) {
            setErrorMessage("Contract not initialized. Please connect your wallet and wait.");
            setIsLoggingIn(false);
            return;
        }

        try {
            const isLoggedIn = await contract.login(username, email);
            if (isLoggedIn) {
                setSuccessMessage("Login successful!");
                setUsername('');
                setEmail('');
                navigate('/profile');
            } else {
                setErrorMessage("Invalid credentials.");
            }
        } catch (error) {
            console.error("Login error:", error);
            handleErrorMessage(error);
        } finally {
            setIsLoggingIn(false);
        }
    };

    const handleErrorMessage = (error) => {
        if (error.reason) {
            setErrorMessage(error.reason);
        } else if (error.message.includes("User not found")) {
            setErrorMessage("User not found. Please check your username.");
        } else if (error.message.includes("Incorrect email")) {
            setErrorMessage("Incorrect email. Please check your email.");
        } else {
            setErrorMessage("An error occurred during login: " + error.message);
        }
    };

    return (
        <div className="login-container">
            <div className="login-form-wrapper">
                <div className="login-form-content">
                    <div className="logo">
                    <img src={logo} alt="Logo" />
                        <h1>Decentra</h1>
                    </div>
                    <h2>Welcome back</h2>
                    <p>Please enter your details</p>
                    {errorMessage && <div className="error-message">{errorMessage}</div>}
                    {successMessage && <div className="success-message">{successMessage}</div>}
                    <form className="login-form" onSubmit={handleLogin}>
                        <div className="input-group">
                            <label htmlFor="username">Username</label>
                            <input
                                type="text"
                                id="username"
                                placeholder="Enter your username"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                required
                            />
                        </div>
                        <div className="input-group">
                            <label htmlFor="email">Email address</label>
                            <input
                                type="email"
                                id="email"
                                placeholder="Enter your email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                        <div className="remember-forgot">
                            <label>
                                <input type="checkbox" /> Remember for 30 days
                            </label>
                            <a href="/forgot-password">Forgot password</a>
                        </div>
                        <button type="submit" disabled={isLoggingIn}>
                            {isLoggingIn ? "Logging In..." : "Login"}
                        </button>
                    </form>
                    <div className="signup-link">
                        <p>Don't have an account?</p>
                        <button onClick={() => navigate('/signup')}>Sign up</button>
                    </div>
                </div>
                <div className="login-illustration">
                <img src={loginimage} alt="login-illustration" />
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
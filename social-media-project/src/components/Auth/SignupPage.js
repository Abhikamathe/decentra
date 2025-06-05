import React, { useState, useEffect } from "react";
import { BrowserProvider, Contract } from "ethers";
import AuthProfileABI from "./AuthProfileABI.json";
import "./Signup.css";
import { useNavigate } from "react-router-dom";
import logo from "./logo.png";

const AUTH_PROFILE_CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

const SignupPage = () => {
    const navigate = useNavigate();
    const [connectedAccount, setConnectedAccount] = useState(null);
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [errorMessage, setErrorMessage] = useState(null);
    const [isSigningUp, setIsSigningUp] = useState(false);
    const [showProfileForm, setShowProfileForm] = useState(false);
    const [showTerms, setShowTerms] = useState(false);
    const [termsAccepted, setTermsAccepted] = useState(false);
    
    const [fullName, setFullName] = useState("");
    const [dob, setDob] = useState("");
    const [gender, setGender] = useState("");
    const [bio, setBio] = useState("");
    
    useEffect(() => {
        checkWalletConnection();
    }, []);

    const checkWalletConnection = async () => {
        if (window.ethereum) {
            try {
                const accounts = await window.ethereum.request({ method: "eth_accounts" });
                if (accounts.length > 0) {
                    setConnectedAccount(accounts[0]);
                }
            } catch (error) {
                console.error("Error checking wallet connection:", error);
            }
        }
    };

    const connectWallet = async () => {
        if (!window.ethereum) {
            alert("Please install MetaMask!");
            return;
        }
        
        try {
            const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
            setConnectedAccount(accounts[0]);
        } catch (error) {
            console.error("Error connecting wallet:", error);
            setErrorMessage("Wallet connection failed: " + error.message);
        }
    };

    const handleSignup = async (event) => {
        event.preventDefault();
        setErrorMessage(null);
        
        if (!username || !email) {
            setErrorMessage("Please fill in all fields.");
            return;
        }
        if (!connectedAccount) {
            setErrorMessage("Please connect your wallet first!");
            return;
        }

        // Show terms and conditions before proceeding
        setShowTerms(true);
    };

    const proceedWithSignup = async () => {
        setIsSigningUp(true);
        try {
            const provider = new BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();
            const contract = new Contract(AUTH_PROFILE_CONTRACT_ADDRESS, AuthProfileABI, signer);

            const tx = await contract.createAccount(username, email);
            await tx.wait();
            setShowProfileForm(true);
            setShowTerms(false);
        } catch (error) {
            console.error("Signup error:", error);
            setErrorMessage("Error signing up: " + (error.reason || error.message));
        } finally {
            setIsSigningUp(false);
        }
    };

    const handleProfileSubmit = async (event) => {
        event.preventDefault();
        setErrorMessage(null);
        
        // Check age restriction
        const birthDate = new Date(dob);
        const today = new Date();
        const age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        
        if (age < 18) {
            setErrorMessage("You must be at least 18 years old to create an account.");
            return;
        }
        
        if (!dob || !gender || !bio) {
            setErrorMessage("Please fill in all required profile fields.");
            return;
        }

        try {
            const provider = new BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();
            const contract = new Contract(AUTH_PROFILE_CONTRACT_ADDRESS, AuthProfileABI, signer);

            const tx = await contract.createProfile(fullName, dob, gender, bio);
            await tx.wait();
            
            navigate("/profile");
        } catch (error) {
            console.error("Profile creation error:", error);
            setErrorMessage("Error creating profile: " + (error.reason || error.message));
        }
    };

    return (
        <div className="signup-container">
            {showTerms && (
                <div className="terms-overlay">
                    <div className="terms-container">
                        <div className="terms-header">
                            <h2>Terms & Conditions</h2>
                            <div className="terms-icon">📜</div>
                        </div>
                        <div className="terms-content">
                            <div className="terms-scroll">
                                <h3>Welcome to Decentra</h3>
                                <p>By using our decentralized social media platform Decentra, you agree to the following terms:</p>
                                
                                <h4>1. Decentralization</h4>
                                <p>Decentra operates on blockchain technology. Your content is stored on a decentralized network and cannot be easily removed once posted.</p>
                                
                                <h4>2. Privacy</h4>
                                <p>While we respect your privacy, blockchain transactions are public. Your wallet address and interactions with the platform are visible on the blockchain.</p>
                                
                                <h4>3. Content Ownership</h4>
                                <p>You retain ownership of your content, but grant Decentra a license to display and distribute it on the platform.</p>
                                
                                <h4>4. Prohibited Content</h4>
                                <p>You agree not to post illegal, harmful, threatening, abusive, harassing, defamatory, or otherwise objectionable content.</p>
                                
                                <h4>5. Age Restriction</h4>
                                <p>You confirm that you are at least 18 years old.</p>
                            </div>
                        </div>
                        <div className="terms-actions">
                            <label className="terms-checkbox">
                                <input 
                                    type="checkbox" 
                                    checked={termsAccepted} 
                                    onChange={() => setTermsAccepted(!termsAccepted)} 
                                />
                                <span>I have read and agree to the Terms & Conditions</span>
                            </label>
                            <div className="terms-buttons">
                                <button 
                                    className="decline-button" 
                                    onClick={() => setShowTerms(false)}
                                >
                                    Decline
                                </button>
                                <button 
                                    className="accept-button" 
                                    disabled={!termsAccepted} 
                                    onClick={proceedWithSignup}
                                >
                                    Accept & Continue
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            
            <div className="signup-wrapper">
                <div className="signup-form-section">
                    <div className="appname">
                        <img src={logo} alt="Decentra Logo" className="logo" />
                        <h1>Decentra</h1>
                    </div>
                    <h2>Get Started</h2>
                    <p className="welcome-text">Welcome to Decentra - Let's create your account</p>
                    {errorMessage && <div className="error-message">{errorMessage}</div>}
                    <form onSubmit={handleSignup}>
                        <input type="text" 
                            placeholder="Username" 
                            value={username} 
                            onChange={(e) => setUsername(e.target.value)} 
                            required 
                        />
                        <input type="email" 
                            placeholder="Email" 
                            value={email} 
                            onChange={(e) => setEmail(e.target.value)} 
                            required 
                        />
                        <button type="submit" disabled={isSigningUp || !connectedAccount}>
                            {isSigningUp ? "Signing Up..." : "Sign Up"}
                        </button>
                    </form>
                    {!connectedAccount && (
                        <button onClick={connectWallet}>
                            Connect Wallet
                        </button>
                    )}
                    {connectedAccount && (
                        <p className="connected-account">
                            Connected: {connectedAccount.slice(0, 6)}...{connectedAccount.slice(-4)}
                        </p>
                    )}
                    <p className="login-link">
                        Already have an account?{" "}
                        <button onClick={() => navigate('/login')}>Log in</button>
                    </p>
                    <p className="metamask-note">
                        Ensure your wallet is connected before signing up.
                    </p>
                </div>
                
                <div className="right-section-container">
                    <div className={`promo-section ${showProfileForm ? 'fade-out' : ''}`}>
                        <h1>Enter the Future of Social Media, today</h1>
                        <div className="balance-card">
                            <h3>"WAKE-UP CALL TO THE WEB: 
                                Decentra is not just a social media platform, 
                                it's a REVOLUTION AGAINST THE STATUS QUO." </h3>
                               <p> Get ready to take back control of your digital life and SHATTER 
                                THE CHAINS OF ALGORITHMIC OPPRESSION!</p>
                        
                        </div>
                    </div>
                    
                    <div className={`profile-form-section ${showProfileForm ? 'fade-in' : ''}`}>
                        <h2>Create Your Profile</h2>
                        {errorMessage && <div className="error-message">{errorMessage}</div>}
                        <form onSubmit={handleProfileSubmit}>
                            <input
                                type="text"
                                placeholder="Full Name"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                            />
                            <input
                                type="date"
                                value={dob}
                                onChange={(e) => setDob(e.target.value)}
                                required
                            />
                            <div className="gender-selection">
                                <label>Gender:</label>
                                <div className="radio-group">
                                    <label>
                                        <input
                                            type="radio"
                                            name="gender"
                                            value="Male"
                                            checked={gender === "Male"}
                                            onChange={(e) => setGender(e.target.value)}
                                            required
                                        />
                                        Male
                                    </label>
                                    <label>
                                        <input
                                            type="radio"
                                            name="gender"
                                            value="Female"
                                            checked={gender === "Female"}
                                            onChange={(e) => setGender(e.target.value)}
                                        />
                                        Female
                                    </label>
                                    <label>
                                        <input
                                            type="radio"
                                            name="gender"
                                            value="Other"
                                            checked={gender === "Other"}
                                            onChange={(e) => setGender(e.target.value)}
                                        />
                                        Other
                                    </label>
                                </div>
                            </div>
                            <textarea
                                placeholder="Bio"
                                value={bio}
                                onChange={(e) => setBio(e.target.value)}
                                required
                            />
                            <button type="submit">Save Profile</button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SignupPage;
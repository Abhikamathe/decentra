import React, { useEffect, useState } from "react";
import { BrowserProvider, Contract } from "ethers";
import { create } from 'ipfs-http-client';
import AuthProfileABI from "./AuthProfileABI.json";
import PostContractABI from "./PostContractABI.json";
import "./Profile.css";
import { Buffer } from 'buffer';
import { useNavigate } from "react-router-dom";
import { ipfsService } from '../../services/ipfsService';
import { ethers } from 'ethers';

const authContractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const postContractAddress = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

const ProfilePage = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState("");
  const [bio, setBio] = useState("");
  const [gender, setGender] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [profileImage, setProfileImage] = useState("");
  const [lastUpdatedBy, setLastUpdatedBy] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [contentTypes, setContentTypes] = useState({});
  const [userPosts, setUserPosts] = useState([]);
  const [selectedPost, setSelectedPost] = useState(null);
  const [downloadLoading, setDownloadLoading] = useState({});
  const [showPostActions, setShowPostActions] = useState({});

  useEffect(() => {
    const handleClickOutside = (event) => {
      const settingsContainer = document.querySelector('.settings-container');
      if (settingsContainer && !settingsContainer.contains(event.target)) {
        setShowSettings(false);
      }
    };
  
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Modify this useEffect to handle post actions dropdown properly
  useEffect(() => {
    const handleGlobalClick = (event) => {
      const settingsContainer = document.querySelector('.settings-container');
      if (settingsContainer && !settingsContainer.contains(event.target)) {
        setShowSettings(false);
      }
  
      // Check if click is outside the post actions dropdown
      if (!event.target.closest('.post-actions-trigger') && !event.target.closest('.post-actions-dropdown')) {
        setShowPostActions({});
      }
    };
  
    document.addEventListener('mousedown', handleGlobalClick);
    return () => {
      document.removeEventListener('mousedown', handleGlobalClick);
    };
  }, []);

  useEffect(() => {
    fetchProfileData();
  }, []);

  useEffect(() => {
    const fetchContentTypes = async () => {
      const types = {};
      for (const post of userPosts) {
        try {
          const gateways = [
            'https://ipfs.io/ipfs/',
            'https://dweb.link/ipfs/',
            'https://cloudflare-ipfs.com/ipfs/'
          ];

          let contentType = null;
          for (const gateway of gateways) {
            try {
              const url = post.imageUrl.replace('https://ipfs.io/ipfs/', gateway);
              const response = await fetch(url, {
                method: 'HEAD',
                mode: 'cors',
                headers: {
                  'Accept': '*/*'
                }
              });
              
              if (response.ok) {
                contentType = response.headers.get('Content-Type');
                break;
              }
            } catch (error) {
              continue;
            }
          }

          if (!contentType) {
            contentType = post.imageUrl.toLowerCase().endsWith('.mp4') ? 
              'video/mp4' : 'image/jpeg';
          }

          types[post.contentHash] = contentType;
        } catch (error) {
          console.error('Error fetching content type:', error);
          types[post.contentHash] = 'image/jpeg';
        }
      }
      setContentTypes(types);
    };
  
    if (userPosts.length > 0) {
      fetchContentTypes();
    }
  }, [userPosts]);

  const getContract = async () => {
    if (!window.ethereum) {
      console.error("MetaMask is not installed.");
      return null;
    }
    const provider = new BrowserProvider(window.ethereum);
    await window.ethereum.request({ method: "eth_requestAccounts" });
    const signer = await provider.getSigner();
    return { contract: new Contract(authContractAddress, AuthProfileABI, signer), signer };
  };

  const getPostContract = async () => {
    try {
      if (!window.ethereum) {
        throw new Error("MetaMask is not installed.");
      }
      const provider = new BrowserProvider(window.ethereum);
      await window.ethereum.request({ method: "eth_requestAccounts" });
      const signer = await provider.getSigner();
      const contract = new Contract(postContractAddress, PostContractABI, signer);
      return { contract, signer };
    } catch (error) {
      console.error("Error getting post contract:", error);
      return { contract: null, signer: null };
    }
  };

  const ipfs = create({
    host: 'localhost', 
    port: 5001,
    protocol: 'http',
    headers: {
      'Access-Control-Allow-Origin': ['*'],
      'Access-Control-Allow-Methods': ['PUT', 'POST', 'GET']
    },
    timeout: 10000
  });
  
  const uploadToIPFS = async (file) => {
    try {
      if (file.size > 5242880) {
        throw new Error("File size too large. Maximum size is 5MB");
      }
      
      try {
        const idResponse = await ipfs.id();
        if (!idResponse || !idResponse.id) {
          throw new Error("Invalid IPFS node response");
        }
      } catch (error) {
        console.error('IPFS connection error:', error);
        throw new Error("Cannot connect to IPFS node. Please ensure the IPFS daemon is running (ipfs daemon)");
      }
  
      const added = await ipfs.add(file, {
        progress: (prog) => console.log(`Upload progress: ${prog}`),
        pin: true,
        timeout: 30000
      });
      
      if (!added || !added.path) {
        throw new Error("Failed to upload to IPFS");
      }
      return added.path;
    } catch (error) {
      console.error('Error uploading file: ', error);
      alert(error.message || "Failed to upload file. Make sure IPFS daemon is running.");
      return null;
    }
  };

  const fetchComments = async (post) => {
    try {
      const { contract } = await getPostContract();
      const comments = await contract.getPostComments(post.author, post.contentHash);
      return comments.filter(comment => !comment.isDeleted);
    } catch (error) {
      console.error('Error fetching comments:', error);
      return [];
    }
  };

  const fetchUserPosts = async (userAddress) => {
    try {
      const { contract } = await getPostContract();
      if (!contract) {
        throw new Error("Failed to initialize contract");
      }
  
      const userPosts = await contract.getProfilePosts(userAddress);
      const formattedPosts = await Promise.all(userPosts
        .filter(post => post && !post.isDeleted)
        .map(async post => {
          try {
            // Improve video detection logic similar to Feed.js
            const isVideo = post.isVideo || 
                           post.contentHash.toLowerCase().endsWith('.mp4') || 
                           post.contentHash.toLowerCase().includes('video');
            
            return {
              contentHash: post.contentHash,
              description: post.description,
              author: post.author,
              timestamp: post.timestamp.toString(),
              likesCount: post.likesCount?.toString() || '0',
              comments: post.comments || [],
              imageUrl: `https://ipfs.io/ipfs/${post.contentHash}`,
              isVideo: isVideo,
              contentUrl: `https://ipfs.io/ipfs/${post.contentHash}`,
              commentCount: post.comments?.length || 0
            };
          } catch (error) {
            console.error('Error processing post:', error);
            return null;
          }
        }));
  
      setUserPosts(formattedPosts
        .filter(post => post)
        .sort((a, b) => Number(b.timestamp) - Number(a.timestamp))
      );
    } catch (error) {
      console.error('Error fetching user posts:', error);
      alert('Failed to fetch posts. Please check your network connection.');
    }
  };

  const fetchProfileImage = async (userAddress) => {
    try {
      const { contract } = await getContract();
      const [imageHash, updatedBy] = await contract.getProfileImage(userAddress);
      if (imageHash) {
        console.log("Profile Image Hash:", imageHash);
        setProfileImage(`https://ipfs.io/ipfs/${imageHash}`);
        setLastUpdatedBy(updatedBy);
      }
    } catch (error) {
      console.error("Error fetching profile image:", error);
    }
  };

  const fetchProfileData = async () => {
    try {
      const { contract, signer } = await getContract();
      if (!contract || !signer) return;
      
      const userAddress = await signer.getAddress();
      await fetchUserPosts(userAddress);
      
      try {
        const userData = await contract.getUser(userAddress);
        const [username, email, isRegistered] = [
          userData[0],
          userData[1],
          userData[2]
        ];
        
        if (!isRegistered) {
          navigate("/signup");
          return;
        }

        const profile = await contract.getProfile(userAddress);
        
        if (profile) {
          setName(profile[0] || '');
          setUsername(profile[1] || '');
          setEmail(profile[2] || '');
          setDob(profile[3] || '');
          setGender(profile[4] || '');
          setBio(profile[5] || '');
        }

        await fetchProfileImage(userAddress);
      } catch (error) {
        if (error.message.includes("Profile does not exist")) {
          navigate("/signup");
        } else {
          throw error;
        }
      }
    } catch (error) {
      console.error("Error fetching profile data:", error);
    }
  };

  const handleFeedClick = () => {
    navigate('/feed');
  };

  const handleEditProfile = () => {
    setIsEditing(true);
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem('userAddress');
      navigate("/login");
    } catch (error) {
      console.error("Logout error:", error);
      alert("Failed to logout: " + error.message);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      const { contract, signer } = await getContract();
      if (!contract) {
        alert("Failed to connect to wallet");
        return;
      }

      const userAddress = await signer.getAddress();
      
      const { contract: postContract } = await getPostContract();
      const userPosts = await postContract.getProfilePosts(userAddress);
      const activePosts = userPosts.filter(post => !post.isDeleted);

      if (activePosts.length > 0) {
        alert("Please delete all your posts before deleting your account. You have " + activePosts.length + " active posts.This helps ensure your data remains intact. We appreciate your cooperation!");
        return;
      }

      const isConfirmed = window.confirm("Are you sure you want to delete your account? This action cannot be undone.");
      if (!isConfirmed) return;

      try {
        await contract.getUser(userAddress);
      } catch (error) {
        alert("Account not found");
        return;
      }

      const tx = await contract.deleteAccount();
      await tx.wait();
      
      alert("Account deleted successfully");
      navigate("/signup");
    } catch (error) {
      console.error("Error deleting account:", error);
      alert("Failed to delete account: " + (error.reason || error.message));
    }
  };

  const handleImageChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
  
    try {
      const reader = new FileReader();
      reader.readAsArrayBuffer(file);
  
      reader.onloadend = async () => {
        try {
          const buffer = Buffer.from(reader.result);
          const imageHash = await ipfsService.uploadFile(buffer);
          
          if (imageHash) {
            const { contract, signer } = await getContract();
            const tx = await contract.setProfileImage(imageHash);
            await tx.wait();
            await fetchProfileImage(await signer.getAddress());
            alert("Profile picture updated successfully!");
          }
        } catch (error) {
          console.error("Error uploading to IPFS:", error);
          alert("Failed to upload image. Make sure IPFS daemon is running.");
        }
      };
    } catch (error) {
      console.error("Error updating profile picture:", error);
      alert("Failed to update profile picture");
    }
  };

  const handleUpdateProfile = async (event) => {
    event.preventDefault();
    try {
      const { contract, signer } = await getContract();
      if (!contract) {
        alert("Failed to connect to wallet");
        return;
      }
  
      if (!name || !dob || !gender || !bio) {
        alert("Please fill in all fields");
        return;
      }
  
      const userAddress = await signer.getAddress();
      const [, , isRegistered] = await contract.getUser(userAddress);
  
      let tx;
      if (!isRegistered) {
        tx = await contract.createProfile(name, dob, gender, bio);
      } else {
        tx = await contract.updateProfile(name, dob, gender, bio);
      }
      
      await tx.wait();
      setIsEditing(false);
      alert("Profile updated successfully!");
      fetchProfileData();
    } catch (error) {
      console.error("Update profile error:", error);
      alert("Failed to update profile: " + (error.reason || error.message));
    }
  };

  const handlePostClick = (post) => {
    setSelectedPost(post);
  };

  const handleClosePost = () => {
    setSelectedPost(null);
  };

  const handleDeletePost = async (post) => {
    if (!post || !post.contentHash) {
      alert('Invalid post data');
      return;
    }
  
    const isConfirmed = window.confirm("Are you sure you want to delete this post? This action cannot be undone.");
    if (!isConfirmed) return;
  
    try {
      const { contract, signer } = await getPostContract();
      if (!contract || !signer) {
        alert('Please connect your wallet');
        return;
      }
  
      const userAddress = await signer.getAddress();
      
      if (!post.author || post.author.toLowerCase() !== userAddress.toLowerCase()) {
        alert('You can only delete your own posts');
        return;
      }
  
      const tx = await contract.deletePost(post.contentHash);
      await tx.wait();
  
      setSelectedPost(null);
      setShowPostActions(false);
      
      await fetchUserPosts(userAddress);
      alert('Post deleted successfully!');
    } catch (error) {
      console.error('Error deleting post:', error);
      alert('Failed to delete post: ' + (error.message || 'Unknown error'));
    }
  };
  
  const handleSharePost = (post) => {
    const postUrl = `${window.location.origin}/post/${post.contentHash}`;
    navigator.clipboard.writeText(postUrl);
    alert('Post link copied to clipboard!');
  };
  
  const handleDownloadPost = async (post) => {
    try {
      setDownloadLoading(prev => ({ ...prev, [post.contentHash]: true }));
      
      const response = await fetch(post.imageUrl);
      if (!response.ok) throw new Error('Failed to fetch image');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `post-${post.contentHash.slice(0, 8)}.jpg`;
      document.body.appendChild(a);
      a.click();
      
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
    } catch (error) {
      console.error('Error downloading post:', error);
      alert('Failed to download post: ' + error.message);
    } finally {
      setDownloadLoading(prev => ({ ...prev, [post.contentHash]: false }));
    }
  };

  return (
    <div className="profile-container">
      <div className="profile-card">
        <div className="profile-header">
          <div className="header-content">
            <div className="header-name-content">
              <h2>{name || 'Your Profile'}</h2>
              {!isEditing && (
                <button onClick={handleEditProfile} className="edit-button">
                  Edit Profile
                </button>
              )}
            </div>
            <div className="profile-image-container">
              {profileImage ? (
                <img 
                  src={profileImage} 
                  alt="Profile" 
                  className="profile-image" 
                  onError={(e) => {
                    e.target.onerror = null;
                  }}
                />
              ) : (
                <div className="profile-image-placeholder">
                  <span>{name ? name[0].toUpperCase() : 'U'}</span>
                </div>
              )}
            </div>
          </div>
          <div className="profile-actions">
            {!isEditing && (
              <div className="settings-container">
                <button onClick={() => setShowSettings(!showSettings)} className="settings-button">
                  Settings
                </button>
                {showSettings && (
                  <div className="settings-dropdown">
                    <button onClick={handleLogout} className="dropdown-button">
                      Logout
                    </button>
                    <button onClick={handleDeleteAccount} className="dropdown-button delete">
                      Delete Account
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {!isEditing ? (
          <>
            <div className="profile-details">
              <p className="username">@{username}</p>
              <p>{email}</p>
              <p>{dob}</p>
              <p>{gender}</p>
              <p className="bio">{bio}</p>
              <div className="profile-actions-bottom">
                <button onClick={handleFeedClick} className="feed-button">
                  Go to Feed
                </button>
              </div>
            </div>

            <div className="user-posts-section">
              <div className="posts-section-header">
                <h3>Posts</h3>
              </div>
            
              {userPosts.length > 0 ? (
                <div className="posts-grid">
                  {userPosts.map((post) => (
                    <div 
                      key={post.contentHash} 
                      className="post-grid-item"
                      onClick={() => handlePostClick(post)}
                    >
                      {post.isVideo ? (
                        <video 
                          src={post.contentUrl} 
                          className="post-thumbnail"
                          preload="metadata"
                        />
                      ) : (
                        <img 
                          src={post.contentUrl} 
                          alt="" 
                          className="post-thumbnail"
                        />
                      )}
                      
                      <div className="post-overlay">
                        <div className="post-overlay-stats">
                          <div className="post-overlay-stat">
                            <span>❤️</span>
                            {post.likesCount}
                          </div>
                          <div className="post-overlay-stat">
                            <span>💬</span>
                            {post.commentCount}
                          </div>
                        </div>
                      </div>
                      
                      {post.isVideo && (
                        <div className="post-type-indicator">
                          📹
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-posts-message">
                  No posts yet
                </div>
              )}
            </div>
          </>
        ) : (
          <form onSubmit={handleUpdateProfile} className="edit-form">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="back-profile-btn"
            >
              Back to Profile
            </button>
            
            <div className="profile-image-edit">
              <input
                type="file"
                id="profile-image-input"
                accept="image/*"
                onChange={handleImageChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                onClick={() => document.getElementById('profile-image-input').click()}
                className="upload-image-button"
              >
                {profileImage ? 'Change Profile Picture' : 'Add Profile Picture'}
              </button>
              {lastUpdatedBy && (
                <p className="last-updated">Last updated by: {lastUpdatedBy}</p>
              )}
            </div>
            
            <div className="input-group">
              <label>Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="input-group">
              <label>Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                required
              />
            </div>
            <div className="input-group">
              <label>Gender</label>
              <input
                type="text"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                required
              />
            </div>
            <div className="input-group">
              <label>Bio</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                required
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="save-button">
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="cancel-button"
              >
                Cancel
              </button>
            </div>
          </form>
        )}


{selectedPost && (
  <div className="post-modal-overlay" onClick={handleClosePost}>
    <div className="post-modal-content" onClick={e => e.stopPropagation()}>
      <div className="post-modal-header">
        <div className="modal-header-left">
          <div className="post-user-image">
            <img src={profileImage} alt="Profile" className="post-user-image" />
          </div>
          <span className="post-profile-username">@{username}</span>
         
        </div>
        
        <div className="modal-header-right">
        <span className="post-timestamp">{new Date(Number(selectedPost.timestamp) * 1000).toLocaleString()}</span>
            <div className="post-actions-container">
              <button 
                className="post-actions-trigger"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowPostActions(prev => ({
                    ...prev,
                    [selectedPost.contentHash]: !prev[selectedPost.contentHash]
                  }));
                }}
              >
                ⋮
              </button>
              
              {showPostActions[selectedPost.contentHash] && (
                <div className="post-actions-dropdown">
                  <button 
                    className="post-action-button"
                    onClick={() => handleDownloadPost(selectedPost)}
                  >
                    ⬇️ Download Post
                  </button>
                  <button 
                    className="post-action-button"
                    onClick={() => handleSharePost(selectedPost)}
                  >
                    📤 Share Post
                  </button>
                  <button 
                    className="post-action-button delete"
                    onClick={() => handleDeletePost(selectedPost)}
                  >
                    🗑️ Delete Post
                  </button>
                </div>
              )}
            </div>
          
          <button className="close-modal-profile" onClick={handleClosePost}>×</button>
        </div>
      </div>

      <div className="post-modal-main">
        <div className="post-modal-image">
          {selectedPost.isVideo ? (
            <video src={selectedPost.contentUrl} controls />
          ) : (
            <img src={selectedPost.contentUrl} alt="Post content" />
          )}
        </div>

        <div className="post-modal-details">
          <p className="post-description">
            <span className="post-username">@{username}</span> {selectedPost.description}
          </p>
          <div className="post-stats">
            <span className="like-count">❤️ {selectedPost.likesCount?.toString() || '0'} likes</span>
            <span>💬 {selectedPost.comments?.length || '0'} comments</span>
          </div>
          
          <div className="comments-list">
            {selectedPost.comments && selectedPost.comments.length > 0 ? (
              selectedPost.comments.map((comment, index) => (
                <div key={index} className="comment">
                  <span className="comment-username">{comment.commenterUsername || comment.username || 'Anonymous'}</span>
                 :<span className="comment-text">{comment.commentText || comment.text}</span>
                </div>
              ))
            ) : (
              <div className="no-comments">No comments yet</div>
            )}
          </div>
        </div>
      </div>
    </div>
  </div>
)}
      </div>
    </div>
  );
};

export default ProfilePage;

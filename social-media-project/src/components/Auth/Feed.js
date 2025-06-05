import React, { useState, useEffect } from 'react';
import { BrowserProvider, Contract } from "ethers";
import PostContractABI from './PostContractABI.json';
import './Feed.css';
import { Buffer } from 'buffer';
import { ipfsService } from '../../services/ipfsService';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import logo from './logo.png';

const authContractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const contractAddress = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

const AuthProfileABI = require('./AuthProfileABI.json'); // Ensure the ABI is correctly imported


const IPFS_GATEWAYS = [
  'https://ipfs.io/ipfs/',
  'https://cloudflare-ipfs.com/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
  'https://dweb.link/ipfs/',
  'https://gateway.ipfs.io/ipfs/',
  'https://cf-ipfs.com/ipfs/',
  'https://ipfs.fleek.co/ipfs/',
  'https://ipfs.infura.io/ipfs/',
  'https://ipfs.eternum.io/ipfs/',
  'https://ipfs.filebase.io/ipfs/',
  'https://hardbin.com/ipfs/',
  'https://jorropo.net/ipfs/',
  'https://ipfs.best-practice.se/ipfs/',
  'https://ipfs.2read.net/ipfs/',
  'https://ipfs.runfission.com/ipfs/'
];

const Feed = ({ connectedAccount }) => {
  const [posts, setPosts] = useState([]);
  const [profileImage, setProfileImage] = useState("");
  const [contentTypes, setContentTypes] = useState({});
  const [fileType, setFileType] = useState('image');
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPost, setNewPost] = useState({ description: '' });
  const [likeLoading, setLikeLoading] = useState({});
  const [showCommentForm, setShowCommentForm] = useState({});
  const [commentText, setCommentText] = useState({});
  const [showPostActions, setShowPostActions] = useState({});
  const [downloadLoading, setDownloadLoading] = useState({});
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [userCount, setUserCount] = useState(0);
  const navigate = useNavigate();
  const [expandedDescriptions, setExpandedDescriptions] = useState({});
  const [commentPopupPosition, setCommentPopupPosition] = useState(null);

  const getContract = async () => {
    if (!window.ethereum) throw new Error("MetaMask is not installed.");
    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    return new Contract(contractAddress, PostContractABI, signer);
  };

  const getAuthProfileContract = async () => {
    if (!window.ethereum) throw new Error("MetaMask is not installed.");
    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = new Contract(authContractAddress, AuthProfileABI, signer);
    return contract;
  };

  // Update fetchPosts to use gatewayIndex and contentUrl
  const fetchPosts = async () => {
    try {
      setLoading(true);
      const contract = await getContract();
      const authContract = await getAuthProfileContract();

      const feedPosts = await contract.getFeedPosts();
      console.log("Fetched posts:", feedPosts.length);

      const uniquePosts = new Map();

      await Promise.all(feedPosts
        .filter(post => !post.isDeleted)
        .map(async post => {
          const authorProfilePic = await fetchProfileImage(authContract, post.author);

          // Determine if post is video based on content type or extension
          const isVideo = post.isVideo ||
            (post.fileExtension && ['mp4', 'webm', 'ogg'].includes(post.fileExtension.toLowerCase()));

          const formattedPost = {
            contentHash: post.contentHash,
            description: post.description,
            author: post.author,
            authorUsername: post.authorUsername || 'Anonymous',
            timestamp: post.timestamp?.toString() || '0',
            likesCount: post.likesCount?.toString() || '0',
            commentCount: post.commentCount?.toString() || '0',
            comments: post.comments ? post.comments.map(comment => ({
              username: comment[0] || 'Anonymous',
              text: comment[1] || ''
            })) : [],
            gatewayIndex: 0,
            isVideo: isVideo,
            authorProfilePic
          };

          if (!uniquePosts.has(post.contentHash)) {
            uniquePosts.set(post.contentHash, formattedPost);
          }
        })
      );

      const formattedPosts = Array.from(uniquePosts.values())
        .sort((a, b) => Number(b.timestamp) - Number(a.timestamp));

      setPosts(formattedPosts);
    } catch (error) {
      console.error('Error fetching global feed posts:', error);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  // Update the handleImageError to switch gateways
  const handleMediaError = (e, post) => {
    setPosts(prevPosts =>
      prevPosts.map(p => {
        if (p.contentHash === post.contentHash) {
          const nextGatewayIndex = (p.gatewayIndex + 1) % IPFS_GATEWAYS.length;
          // Update the src of the media element
          if (e && e.target) {
            e.target.src = `${IPFS_GATEWAYS[nextGatewayIndex]}${p.contentHash}`;
          }
          return { ...p, gatewayIndex: nextGatewayIndex };
        }
        return p;
      })
    );
  };

  const fetchRegisteredUsers = async () => {
    try {
      const contract = await getContract();
      const feedPosts = await contract.getFeedPosts();
      const uniqueUsers = [...new Set(feedPosts
        .filter(post => !post.isDeleted)
        .map(post => ({
          address: post.author,
          username: post.authorUsername
        }))
      )];
      setRegisteredUsers(uniqueUsers);
      setUserCount(uniqueUsers.length);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const handlePostSubmit = async (event) => {
    event.preventDefault();
    
    if (!selectedFile) {
      alert('Please select a file to upload');
      return;
    }
    
    try {
      setLoading(true);
      
      // Upload file to IPFS
      const ipfsHash = await ipfsService.uploadFile(selectedFile);
      
      // Create post on blockchain with IPFS hash
      const contract = await getContract();
      const fileExtension = selectedFile.type.split('/')[1];
      
      const tx = await contract.createPost(
        ipfsHash, // Use IPFS hash
        newPost.description,
        fileExtension // Pass the file extension
      );
      
      await tx.wait();
      console.log('Post created successfully');
      
      // Close modal and reset form
      setIsModalOpen(false);
      setNewPost({ description: '' });
      setSelectedFile(null);
      
      // Refresh posts
      await fetchPosts();
    } catch (error) {
      console.error('Error creating post:', error);
      alert('Failed to create post: ' + (error?.reason || error?.message || error));
    } finally {
      setLoading(false);
    }
  };
  

  const handleComment = async (contentHash) => {
    try {
      if (!commentText[contentHash]?.trim()) {
        alert('Please enter a comment');
        return;
      }
      const contract = await getContract();
      const tx = await contract.commentOnPost(contentHash, commentText[contentHash]);
      await tx.wait();
      setCommentText(prev => ({ ...prev, [contentHash]: '' }));
      await fetchPosts(); // Refresh to get the new comments
    } catch (error) {
      console.error('Error adding comment:', error);
      alert('Failed to add comment: ' + (error?.reason || error?.message || error));
    }
  };
  

  const handleLike = async (contentHash) => {
    try {
      setLikeLoading(prev => ({ ...prev, [contentHash]: true }));
      const contract = await getContract();
      const tx = await contract.likePost(contentHash);
      await tx.wait();
  
      // Refetch posts to update like count
      await fetchPosts();
    } catch (error) {
      console.error('Error liking post:', error);
      alert('Failed to like post: ' + (error?.reason || error?.message || error));
    } finally {
      setLikeLoading(prev => ({ ...prev, [contentHash]: false }));
    }
  };

  const toggleDescriptionExpansion = (contentHash) => {
    setExpandedDescriptions(prev => ({
      ...prev,
      [contentHash]: !prev[contentHash]
    }));
  };
  
  const openCommentPopup = (contentHash, event) => {
    setShowCommentForm({});
    setCommentPopupPosition(contentHash);
    if (!commentText[contentHash]) {
      setCommentText(prev => ({ ...prev, [contentHash]: '' }));
    }
    event.stopPropagation();
  };
  
  const closeCommentPopup = () => {
    setCommentPopupPosition(null);
  };
  
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.comment-popup') && 
          !event.target.closest('.comment-button')) {
        closeCommentPopup();
      }
    };
  
    document.addEventListener('click', handleClickOutside);
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.post-actions-dropdown')) {
        setShowPostActions({});
      }
    };
  
    document.addEventListener('click', handleClickOutside);
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const handleModalClickOutside = (event) => {
      if (event.target.className === 'modal-overlay') {
        setIsModalOpen(false);
        setNewPost({ description: '' });
        setSelectedFile(null);
      }
    };
  
    document.addEventListener('click', handleModalClickOutside);
    return () => {
      document.removeEventListener('click', handleModalClickOutside);
    };
  }, []);

  useEffect(() => {
    if (connectedAccount) {
      fetchPosts();
      fetchRegisteredUsers();
    }
  }, [connectedAccount]);

  const renderPostContent = (post) => {
    try {
      const url = `https://ipfs.io/ipfs/${post.contentHash}`;
      const { isVideo, description } = post;
      return (
        <div className="post">
          <div className="media-container">
            {isVideo ? <video src={url} controls /> : <img src={url} alt="" />}
          </div>
          <div className="post-content">
            {description}
          </div>
          <div className="post-stats">...</div>
        </div>
      );
    } catch (error) {
      console.error('Error rendering content:', error);
      return <p>Unable to load content</p>;
    }
  };

  const handleSharePost = (post) => {
    // Encode the contentHash using Base64 to obfuscate it
    const encodedHash = btoa(post.contentHash);
    const obfuscatedUrl = `${window.location.origin}/post/${encodedHash}`;
    navigator.clipboard.writeText(obfuscatedUrl);
    alert('Obfuscated post link copied to clipboard!');
  };

  const fetchProfileImage = async (contract, userAddress) => {
    try {
      if (!contract || !contract.getProfileImage) {
        console.error("Contract instance or getProfileImage function not available");
        return 'default-profile-pic-url.jpg';
      }

      const [imageHash, updatedBy] = await contract.getProfileImage(userAddress);
      if (imageHash) {
        return `https://ipfs.io/ipfs/${imageHash}`;
      }
      return 'default-profile-pic-url.jpg';
    } catch (error) {
      console.error("Error fetching profile image for address:", userAddress, error);
      return 'default-profile-pic-url.jpg';
    }
  };

  return (
    <>
      <nav className="feed-navbar">
        <div className="nav-left">
          <Link to="/feed" className="nav-logo">
            <img src={logo} alt="Logo" className="nav-logo-image" />
            Decentra
          </Link>
        </div>
        <div className="nav-center">
          <span className="nav-caption">"SHATTER THE CHAINS OF ALGORITHMIC OPPRESSION!"</span>
        </div>
        <div className="nav-right">
          <button className="upload-btn" onClick={() => setIsModalOpen(true)}>
            Upload Post
          </button>
          <Link to="/profile" className="nav-link">Profile</Link>
          <span className="nav-stats">posts: {userCount}</span>
        </div>
      </nav>
      
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="close-modal" onClick={() => {
              setIsModalOpen(false);
              setNewPost({ description: '' });
              setSelectedFile(null);
            }}>×</button>
            <div className="create-post">
              <form onSubmit={handlePostSubmit}>
                <div className="file-upload-container">
                  <input 
                    type="file" 
                    accept={fileType === 'image' ? 'image/*' : 'video/mp4'} // Restrict video to MP4 format
                    onChange={e => setSelectedFile(e.target.files[0])} 
                  />
                  <button 
                    type="button" 
                    className="clear-file-btn" 
                    onClick={() => setSelectedFile(null)}
                  >
                    ×
                  </button>
                </div>
                <div className="file-type-selection">
                  <label>
                    <input 
                      type="radio" 
                      value="image" 
                      checked={fileType === 'image'} 
                      onChange={() => setFileType('image')} 
                    />
                    Image
                  </label>
                  <label>
                    <input 
                      type="radio" 
                      value="video" 
                      checked={fileType === 'video'} 
                      onChange={() => setFileType('video')} 
                    />
                    Video
                  </label>
                </div>
                <textarea
                  placeholder="What's on your mind?"
                  value={newPost.description}
                  onChange={e => setNewPost({ description: e.target.value })}
                />
                <button type="submit" disabled={loading}>
                  {loading ? 'Posting...' : 'Share Post'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <div className="feed-container">
        <div className="main-content">

          <div className="posts">
            {posts.map(post => (
              <div key={`${post.author}-${post.contentHash}`} className="post">
                <div className="post-header">

                  <div className="user-info">
                    <img src={post.authorProfilePic || 'default-profile-pic-url.jpg'} 
                      alt="Profile" className="profile-pic"/>
                    <div className="user-details">
                      <span className="username">{post.authorUsername || 'Anonymous'}</span>
                      <span className="timestamp">
                        {new Date(Number(post.timestamp) * 1000).toLocaleString()}</span>
                     </div>  
                   </div>
                   
                 
                     <button 
                       className="post-actions-trigger-btn"
                       onClick={(e) => {
                         e.stopPropagation();
                         setShowPostActions(prev => ({
                           ...prev,
                           [post.contentHash]: !prev[post.contentHash]
                         }));
                       }}
                     >
                       ⋮
                     </button>
                     {showPostActions[post.contentHash] && (
                       <div className="post-actions-menu">
                         <button 
                           onClick={() => {
                             handleSharePost(post);
                             setShowPostActions({});
                           }}
                         >
                           📤 Share Post
                         </button>
                       </div>
                     )}
                   </div>
                
                <div className="post-content">
                  <div className="media-container">
                    {post.isVideo ? (
                      <video
                        src={`${IPFS_GATEWAYS[post.gatewayIndex]}${post.contentHash}`}
                        controls
                        onError={e => handleMediaError(e, post)}
                      />
                    ) : (
                      <img
                        src={`${IPFS_GATEWAYS[post.gatewayIndex]}${post.contentHash}`}
                        alt="Post"
                        onError={e => handleMediaError(e, post)}
                        loading="lazy"
                        className="post-image"
                      />
                    )}
                  </div>
                  <p>{post.description}</p>
                </div>

                
                <div className="post-stats">
                  <button 
                    onClick={() => handleLike(post.contentHash)}
                    disabled={likeLoading[post.contentHash]}
                    className="like-button"
                  >
                    ❤️ {likeLoading[post.contentHash] ? 'Liking...' : `${post.likesCount} likes`}
                  </button>
                  <button 
                    onClick={(e) => openCommentPopup(post.contentHash, e)}
                    className="comment-button"
                  >
                    💬 {post.commentCount} comments
                  </button>
                  
                    {commentPopupPosition === post.contentHash && (
                      <div className="comment-popup">
                        <div className="comment-popup-header">
                          <span className="comment-popup-title">Comments</span>
                          <button 
                            className="close-comment-popup"
                            onClick={() => setCommentPopupPosition(null)}
                          >
                            ×
                          </button>
                        </div>
                        
                        {/* Comment input form */}
                        <div className="comment-form">
                          <textarea
                            value={commentText[post.contentHash] || ''}
                            onChange={(e) => setCommentText(prev => ({
                              ...prev,
                              [post.contentHash]: e.target.value
                            }))}
                            placeholder="Write a comment..."
                          />
                          <button onClick={() => handleComment(post.contentHash)}>
                            Post Comment
                          </button>
                        </div>

                        {/* Comments list */}
                        <div className="comments-list">
                          {post.comments && post.comments.length > 0 ? (
                            post.comments.map((comment, index) => (
                              <div key={index} className="comment">
                                <span className="comment-username">{comment.username}: </span>
                                <span className="comment-text">{comment.text}</span>
                              </div>
                            ))
                          ) : (
                            <div className="no-comments">No comments yet</div>
                          )}
                        </div>
                      </div>
                    )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};
export default Feed;

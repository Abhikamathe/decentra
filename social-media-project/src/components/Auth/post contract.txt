// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

interface IAuthProfile {
    function isRegistered(address _user) external view returns (bool);
    function getUsername(address _user) external view returns (string memory);
}

contract PostContract {
    IAuthProfile public authProfile;

    struct Post {
        string contentHash;
        string description;
        address author;
        uint256 timestamp;
        uint256 likesCount;
        bool isDeleted;
        bool isVideo;
        string thumbnailHash;
        string fileExtension;
    }

    struct PostView {
        string contentHash;
        string description;
        address author;
        string authorUsername;
        uint256 timestamp;
        uint256 likesCount;
        uint256 commentCount;
        bool isDeleted;
        bool isVideo;
        string thumbnailHash;
        Comment[] comments;
        string fileExtension;
    }

    event PostCreated(address indexed author, string contentHash, string fileExtension);
    event VideoPostCreated(address indexed author, string contentHash, string thumbnailHash, string fileExtension);
    event PostLiked(address indexed liker, string contentHash);
    event PostCommented(address indexed commenter, string contentHash, string commenterUsername, string comment);
    event PostDeleted(address indexed author, string contentHash);

    constructor(address _authProfileAddress) {
        authProfile = IAuthProfile(_authProfileAddress);
    }

    modifier onlyRegistered() {
        require(authProfile.isRegistered(msg.sender), "User not registered");
        _;
    }

    function createPost(
        string memory _contentHash, 
        string memory _description,
        string memory _fileExtension
    ) public onlyRegistered {
        require(bytes(_contentHash).length > 0, "Content hash required");
        require(bytes(_fileExtension).length > 0, "File extension required");
        
        if (!isUserRegistered[msg.sender]) {
            registeredUsers.push(msg.sender);
            isUserRegistered[msg.sender] = true;
        }
        
        if (!isHashStored[_contentHash]) {
            allPostHashes.push(_contentHash);
            isHashStored[_contentHash] = true;
        }
        
        bool isVideoFile = isVideoExtension(_fileExtension);
        
        userPosts[msg.sender][_contentHash] = Post({
            contentHash: _contentHash,
            description: _description,
            author: msg.sender,
            timestamp: block.timestamp,
            likesCount: 0,
            isDeleted: false,
            isVideo: isVideoFile,
            thumbnailHash: "",
            fileExtension: _fileExtension
        });
        
        userPostHashes[msg.sender].push(_contentHash);
        emit PostCreated(msg.sender, _contentHash, _fileExtension);
    }

    function createVideoPost(
        string memory _contentHash, 
        string memory _description,
        string memory _thumbnailHash,
        string memory _fileExtension
    ) public onlyRegistered {
        require(bytes(_contentHash).length > 0, "Content hash required");
        require(bytes(_thumbnailHash).length > 0, "Thumbnail required for video");
        require(bytes(_fileExtension).length > 0, "File extension required");
        
        if (!isUserRegistered[msg.sender]) {
            registeredUsers.push(msg.sender);
            isUserRegistered[msg.sender] = true;
        }
        
        if (!isHashStored[_contentHash]) {
            allPostHashes.push(_contentHash);
            isHashStored[_contentHash] = true;
        }
        
        userPosts[msg.sender][_contentHash] = Post({
            contentHash: _contentHash,
            description: _description,
            author: msg.sender,
            timestamp: block.timestamp,
            likesCount: 0,
            isDeleted: false,
            isVideo: true,
            thumbnailHash: _thumbnailHash,
            fileExtension: _fileExtension
        });
        
        userPostHashes[msg.sender].push(_contentHash);
        emit VideoPostCreated(msg.sender, _contentHash, _thumbnailHash, _fileExtension);
    }

    function isVideoExtension(string memory extension) internal pure returns (bool) {
        bytes32 extensionHash = keccak256(abi.encodePacked(extension));
        return (
            extensionHash == keccak256(abi.encodePacked("mp4")) ||
            extensionHash == keccak256(abi.encodePacked("avi")) ||
            extensionHash == keccak256(abi.encodePacked("mov")) ||
            extensionHash == keccak256(abi.encodePacked("mkv")) ||
            extensionHash == keccak256(abi.encodePacked("webm"))
        );
    }

    function getFeedPosts() public view returns (PostView[] memory) {
        uint256 totalPosts = allPostHashes.length;
        uint256 activePostCount = 0;
        
        for (uint256 i = 0; i < totalPosts; i++) {
            string memory hash = allPostHashes[i];
            for (uint256 j = 0; j < registeredUsers.length; j++) {
                address user = registeredUsers[j];
                if (userPosts[user][hash].author == user && !userPosts[user][hash].isDeleted) {
                    activePostCount++;
                    break;
                }
            }
        }
        
        PostView[] memory feedPosts = new PostView[](activePostCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 0; i < totalPosts; i++) {
            string memory hash = allPostHashes[i];
            for (uint256 j = 0; j < registeredUsers.length; j++) {
                address user = registeredUsers[j];
                if (userPosts[user][hash].author == user && !userPosts[user][hash].isDeleted) {
                    Post storage post = userPosts[user][hash];
                    feedPosts[currentIndex] = PostView({
                        contentHash: hash,
                        description: post.description,
                        author: post.author,
                        authorUsername: authProfile.getUsername(post.author),
                        timestamp: post.timestamp,
                        likesCount: post.likesCount,
                        commentCount: postComments[hash].length,
                        isDeleted: false,
                        isVideo: post.isVideo,
                        thumbnailHash: post.thumbnailHash,
                        comments: postComments[hash],
                        fileExtension: post.fileExtension
                    });
                    currentIndex++;
                    break;
                }
            }
        }
        return feedPosts;
    }

    function getProfilePosts(address _user) public view returns (PostView[] memory) {
        require(authProfile.isRegistered(_user), "User not registered");
        
        string[] storage userHashes = userPostHashes[_user];
        uint256 totalUserPosts = userHashes.length;
        uint256 activeCount = 0;
        
        for (uint256 i = 0; i < totalUserPosts; i++) {
            if (!userPosts[_user][userHashes[i]].isDeleted) {
                activeCount++;
            }
        }
        
        PostView[] memory profilePosts = new PostView[](activeCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 0; i < totalUserPosts; i++) {
            if (!userPosts[_user][userHashes[i]].isDeleted) {
                Post storage post = userPosts[_user][userHashes[i]];
                profilePosts[currentIndex] = PostView({
                    contentHash: post.contentHash,
                    description: post.description,
                    author: post.author,
                    authorUsername: authProfile.getUsername(post.author),
                    timestamp: post.timestamp,
                    likesCount: post.likesCount,
                    commentCount: postComments[post.contentHash].length,
                    isDeleted: false,
                    isVideo: post.isVideo,
                    thumbnailHash: post.thumbnailHash,
                    comments: postComments[post.contentHash],
                    fileExtension: post.fileExtension
                });
                currentIndex++;
            }
        }
        return profilePosts;
    }

    struct Comment {
        string commenterUsername;
        string commentText;
    }

    string[] public allPostHashes;
    mapping(address => string[]) private userPostHashes;
    mapping(address => mapping(string => Post)) public userPosts;
    mapping(string => bool) public isHashStored;
    mapping(address => bool) private isUserRegistered;
    mapping(address => mapping(string => bool)) private userLikes;
    address[] private registeredUsers;
    mapping(string => Comment[]) private postComments;

    function likePost(string memory _contentHash) public onlyRegistered {
        require(isHashStored[_contentHash], "Post does not exist");
        require(!userLikes[msg.sender][_contentHash], "Already liked this post");
        
        for (uint256 i = 0; i < registeredUsers.length; i++) {
            address user = registeredUsers[i];
            if (userPosts[user][_contentHash].author == user) {
                userPosts[user][_contentHash].likesCount++;
                userLikes[msg.sender][_contentHash] = true;
                emit PostLiked(msg.sender, _contentHash);
                break;
            }
        }
    }

    function commentOnPost(string memory _contentHash, string memory _comment) public onlyRegistered {
        require(isHashStored[_contentHash], "Post does not exist");
        require(bytes(_comment).length > 0, "Comment cannot be empty");

        string memory commenterUsername = authProfile.getUsername(msg.sender);
        postComments[_contentHash].push(Comment(commenterUsername, _comment));
        emit PostCommented(msg.sender, _contentHash, commenterUsername, _comment);
    }

    function deletePost(string memory _contentHash) public onlyRegistered {
        require(isHashStored[_contentHash], "Post does not exist");
        Post storage post = userPosts[msg.sender][_contentHash];
        require(post.author == msg.sender, "Only the author can delete this post");
        require(!post.isDeleted, "Post is already deleted");

        post.isDeleted = true;
        emit PostDeleted(msg.sender, _contentHash);
    }

    mapping(address => mapping(string => bool)) private hiddenPosts;

    function hidePost(string memory _contentHash) public onlyRegistered {
        require(isHashStored[_contentHash], "Post does not exist");
        hiddenPosts[msg.sender][_contentHash] = true;
    }

    function isPostHidden(address _user, string memory _contentHash) public view returns (bool) {
        return hiddenPosts[_user][_contentHash];
    }
}
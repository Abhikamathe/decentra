// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

// Add this interface at the top
interface IPostContract {
    function deleteUserPosts(address userAddress) external;
    function registerUser(address user) external;
}

contract AuthProfile {
    struct User {
        string username;
        string email;
        bool isRegistered;
        address profileAddress;
    }

    struct Profile {
        string name;
        string username;
        string email;
        string dob;
        string gender;
        string bio;
        string profileImageHash;
        string videoHash;        // Added for video support
        string videoThumbnail;   // Added for video thumbnail
        address lastUpdatedBy;
    }

    mapping(address => User) public users;
    mapping(string => address) public usernameToAddress;
    mapping(string => address) public emailToAddress;
    mapping(address => Profile) public profiles;
    mapping(address => bool) public isLoggedIn;
    address[] public registeredUsers;
    address public postContractAddress;

    event UserAccountCreated(address indexed userAddress, string username, string email);
    event ProfileCreated(address indexed userAddress, string username);
    event AccountDeleted(address indexed userAddress, string username);
    event ProfileUpdated(address indexed userAddress, string username);
    event UserLoggedOut(address indexed userAddress);
    event UserLoggedIn(address indexed userAddress);
    event ProfileImageUpdated(address indexed userAddress, string imageHash, address updatedBy);
    event ProfileVideoUpdated(address indexed userAddress, string videoHash, string thumbnailHash, address updatedBy);

    function setPostContractAddress(address _postContract) external {
        require(postContractAddress == address(0), "Post contract already set");
        postContractAddress = _postContract;
    }

    // Modify createAccount function
    function createAccount(string memory _username, string memory _email) public {
        require(bytes(_username).length > 0 && bytes(_username).length <= 32, "Username must be 1-32 characters");
        require(bytes(_email).length > 0 && bytes(_email).length <= 64, "Email must be 1-64 characters");
        require(usernameToAddress[_username] == address(0), "Username already exists");
        require(emailToAddress[_email] == address(0), "Email already exists");
        
        address userAddress = msg.sender;
        users[userAddress] = User({
            username: _username,
            email: _email,
            isRegistered: false,
            profileAddress: address(0)
        });
    
        usernameToAddress[_username] = userAddress;
        emailToAddress[_email] = userAddress;
        registeredUsers.push(userAddress);
    
        // Register user in PostContract if it's set
        if (postContractAddress != address(0)) {
            IPostContract(postContractAddress).registerUser(userAddress);
        }
    
        emit UserAccountCreated(userAddress, _username, _email);
    }

    function login(string memory _username, string memory _email) public returns (bool) {
        address userAddress = usernameToAddress[_username];
        require(userAddress != address(0), "User not found");
        require(keccak256(bytes(users[userAddress].email)) == keccak256(bytes(_email)), "Incorrect Email");
        isLoggedIn[msg.sender] = true;
        emit UserLoggedIn(msg.sender);
        return true;
    }

    function logout() public {
        require(isLoggedIn[msg.sender], "User not logged in");
        isLoggedIn[msg.sender] = false;
        emit UserLoggedOut(msg.sender);
    }

    function createProfile(string memory _name, string memory _dob, string memory _gender, string memory _bio) public {
        require(users[msg.sender].isRegistered == false, "Profile already exists");
        require(bytes(_name).length > 0, "Name required");
        require(bytes(_dob).length > 0, "DOB required");
        require(bytes(_gender).length > 0, "Gender required");
        require(bytes(_bio).length > 0, "Bio required");

        users[msg.sender].isRegistered = true;
        users[msg.sender].profileAddress = msg.sender;

        profiles[msg.sender] = Profile({
            name: _name,
            username: users[msg.sender].username,
            email: users[msg.sender].email,
            dob: _dob,
            gender: _gender,
            bio: _bio,
            profileImageHash: "",
            videoHash: "",        // Initialize video hash
            videoThumbnail: "",   // Initialize video thumbnail
            lastUpdatedBy: msg.sender
        });

        emit ProfileCreated(msg.sender, users[msg.sender].username);
    }

    function updateProfile(string memory _name, string memory _dob, string memory _gender, string memory _bio) public {
        require(users[msg.sender].isRegistered, "Profile does not exist");
        require(bytes(_name).length > 0, "Name required");
        require(bytes(_dob).length > 0, "DOB required");
        require(bytes(_gender).length > 0, "Gender required");
        require(bytes(_bio).length > 0, "Bio required");

        profiles[msg.sender].name = _name;
        profiles[msg.sender].dob = _dob;
        profiles[msg.sender].gender = _gender;
        profiles[msg.sender].bio = _bio;
        profiles[msg.sender].lastUpdatedBy = msg.sender;

        emit ProfileUpdated(msg.sender, users[msg.sender].username);
    }

    function setProfileImage(string memory _imageHash) public {
        require(users[msg.sender].isRegistered, "Profile does not exist");
        require(bytes(_imageHash).length > 0, "Image hash required");
        
        profiles[msg.sender].profileImageHash = _imageHash;
        profiles[msg.sender].lastUpdatedBy = msg.sender;
        
        emit ProfileImageUpdated(msg.sender, _imageHash, msg.sender);
    }

    function getProfileImage(address _user) public view returns (string memory, address) {
        require(users[_user].isRegistered, "Profile does not exist");
        Profile storage profile = profiles[_user];
        return (profile.profileImageHash, profile.lastUpdatedBy);
    }

    function getUser(address _user) public view returns (string memory, string memory, bool, address) {
        require(users[_user].profileAddress != address(0), "User does not exist");
        User storage user = users[_user];
        return (user.username, user.email, user.isRegistered, user.profileAddress);
    }

    function setProfileVideo(string memory _videoHash, string memory _thumbnailHash) public {
        require(users[msg.sender].isRegistered, "Profile does not exist");
        require(bytes(_videoHash).length > 0, "Video hash required");
        
        profiles[msg.sender].videoHash = _videoHash;
        profiles[msg.sender].videoThumbnail = _thumbnailHash;
        profiles[msg.sender].lastUpdatedBy = msg.sender;
        
        emit ProfileVideoUpdated(msg.sender, _videoHash, _thumbnailHash, msg.sender);
    }

    function getProfile(address _user) public view returns (
        string memory, 
        string memory, 
        string memory, 
        string memory, 
        string memory, 
        string memory,
        string memory,
        string memory,   // videoHash
        string memory,   // videoThumbnail
        address
    ) {
        require(users[_user].isRegistered, "Profile does not exist");
        Profile storage profile = profiles[_user];
        return (
            profile.name,
            profile.username,
            profile.email,
            profile.dob,
            profile.gender,
            profile.bio,
            profile.profileImageHash,
            profile.videoHash,
            profile.videoThumbnail,
            profile.lastUpdatedBy
        );
    }

    function getUsername(address _user) public view returns (string memory) {
        require(users[_user].profileAddress != address(0), "User does not exist");
        return users[_user].username;
    }

    function deleteAccount() public {
        require(users[msg.sender].profileAddress != address(0), "User does not exist");
        string memory username = users[msg.sender].username;
        string memory email = users[msg.sender].email;
        
        // Delete user's posts if post contract is set
        if (postContractAddress != address(0)) {
            IPostContract(postContractAddress).deleteUserPosts(msg.sender);
        }
        
        // Remove from registeredUsers array
        for (uint i = 0; i < registeredUsers.length; i++) {
            if (registeredUsers[i] == msg.sender) {
                registeredUsers[i] = registeredUsers[registeredUsers.length - 1];
                registeredUsers.pop();
                break;
            }
        }
        
        delete usernameToAddress[username];
        delete emailToAddress[email];
        delete profiles[msg.sender];
        delete users[msg.sender];
        delete isLoggedIn[msg.sender];
        
        emit AccountDeleted(msg.sender, username);
    }

    function isRegistered(address _user) public view returns (bool) {
        return users[_user].isRegistered;
    }

    function exportProfileImage(address _user) public view returns (string memory) {
        require(users[_user].isRegistered, "Profile does not exist");
        return profiles[_user].profileImageHash;
    }
}
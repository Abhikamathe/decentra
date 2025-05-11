const express = require('express');
const multer = require('multer');
const path = require('path');

const app = express();
const PORT = 3001; // Port for backend server

// Set up storage engine for Multer (for file handling)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/'); // Save files to "uploads" directory
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname)); // Add timestamp to file name
  },
});

const upload = multer({ storage: storage });

// Middleware to parse JSON
app.use(express.json());

// Route for handling profile picture upload
app.post('/upload', upload.single('profilePic'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }
  res.json({ filePath: `/uploads/${req.file.filename}` }); // Send back file path
});

// Serve static files from "uploads" folder
app.use('/uploads', express.static('uploads'));

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});

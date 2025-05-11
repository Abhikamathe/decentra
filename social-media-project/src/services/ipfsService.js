import { create } from 'ipfs-http-client';

class IPFSService {
  constructor() {
    this.ipfs = create({
      host: 'localhost',
      port: 5002,
      protocol: 'http'
    });
  }

  async uploadFile(file) {
    try {
      if (file.size > 5242880) {
        throw new Error("File size too large. Maximum size is 5MB");
      }

      // Add retry logic
      let retries = 3;
      let added;
      
      while (retries > 0) {
        try {
          added = await this.ipfs.add(file, {
            progress: (prog) => console.log(`Upload progress: ${prog}`),
            pin: true,
            timeout: 10000 // 10 second timeout
          });
          break;
        } catch (err) {
          retries--;
          if (retries === 0) throw err;
          await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second before retry
        }
      }

      if (!added || !added.path) {
        throw new Error("Failed to upload to IPFS");
      }
      return added.path;
    } catch (error) {
      console.error('IPFS upload error:', error);
      throw error;
    }
  }

  async isConnected() {
    try {
      const id = await this.ipfs.id();
      return Boolean(id);
    } catch (error) {
      console.warn('IPFS connection check failed:', error);
      return false;
    }
  }
}

export const ipfsService = new IPFSService();
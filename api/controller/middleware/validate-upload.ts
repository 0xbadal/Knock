const path = require('path');
const crypto = require('crypto');

// Validation middleware
function validateUpload(options = {}) {
  const {
    maxSize = 10 * 1024 * 1024,
    allowedTypes = [],
  } = options;

  return (req, res, next) => {
    // Check content length
    const contentLength = parseInt(req.headers['content-length']);
    if (contentLength > maxSize) {
      return res.status(413).json({ error: 'File too large' });
    }

    // Check content type
    const contentType = req.headers['content-type'];
    if (allowedTypes.length && !contentType) {
      return res.status(400).json({ error: 'Missing content type' });
    }
    if (allowedTypes.length && !allowedTypes.some(t => contentType.includes(t))) {
      return res.status(400).json({ error: 'Invalid content type' });
    }

    next();
  };
}

// Sanitize filename
function sanitizeFilename(filename) {
  // Remove path components
  const base = path.basename(filename);

  // Remove special characters
  return base
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/\.+/g, '.')
    .slice(0, 255);
}

// Generate safe storage path
function getStoragePath(filename, userId) {
  const sanitized = sanitizeFilename(filename);
  const hash = crypto.randomBytes(8).toString('hex');

  // Distribute files across directories
  const prefix = hash.slice(0, 2);

  return `${userId}/${prefix}/${hash}-${sanitized}`;
}
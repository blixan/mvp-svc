const multer = require('multer');
const { BlobServiceClient, BlobSASPermissions } = require('@azure/storage-blob');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const blobServiceClient = BlobServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);

const containerClient = blobServiceClient.getContainerClient(
  process.env.AZURE_STORAGE_CONTAINER
);

(async () => {
  try {
    await containerClient.createIfNotExists();
  } catch (err) {
    console.error('Error creating container:', err.message);
  }
})();

const allowedMimeTypes = [
  'image/jpeg', 'image/png', 'image/webp',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

// Use memory storage — we manually upload to Azure
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, WEBP, PDF, DOCX allowed.'));
    }
  },
});

async function uploadToAzure(file, folder = 'uploads') {
  const ext = path.extname(file.originalname);
  const blobName = `${folder}/${uuidv4()}${ext}`;
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  await blockBlobClient.uploadData(file.buffer, {
    blobHTTPHeaders: { blobContentType: file.mimetype },
  });

  return blockBlobClient.url; // public URL
}

async function deleteFromAzure(blobUrl) {
  const blobName = blobUrl.split(`${process.env.AZURE_STORAGE_CONTAINER}/`)[1];
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);
  await blockBlobClient.deleteIfExists();
}

async function generateSASUrl(blobUrl, expiresInMinutes = 60) {
  if (!blobUrl) return null;
  const containerString = `${process.env.AZURE_STORAGE_CONTAINER}/`;
  if (!blobUrl.includes(containerString)) return blobUrl;

  const blobName = blobUrl.split(containerString)[1];
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  const expiresOn = new Date();
  expiresOn.setMinutes(expiresOn.getMinutes() + expiresInMinutes);

  return await blockBlobClient.generateSasUrl({
    permissions: BlobSASPermissions.parse("r"),
    expiresOn
  });
}

module.exports = { upload, uploadToAzure, deleteFromAzure, containerClient, generateSASUrl };
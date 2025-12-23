const express = require('express');
const multer = require('multer');
const { analyzePDF } = require('../controllers/pdfController');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// POST /api/pdf/analyze - Analyze uploaded PDF files
router.post('/analyze', upload.array('files'), analyzePDF);

module.exports = router;

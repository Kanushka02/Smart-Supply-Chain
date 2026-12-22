const express = require('express');
const router = express.Router();

const auth = require('../middleware/authMiddleware');
const role = require('../middleware/roleMiddleware');
const { getAuditLogs } = require('../controllers/auditController');

router.get('/audit-logs', auth, role('ADMIN'), getAuditLogs);

module.exports = router;

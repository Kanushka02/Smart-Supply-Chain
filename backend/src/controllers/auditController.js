const prisma = require('../config/prisma');

/**
 * GET /api/audit-logs
 * Admin-only audit trail listing recent product, order, and system actions.
 */
exports.getAuditLogs = async (req, res) => {
  try {
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isInteger(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 200)
      : 100;

    const where = {};
    if (req.query.entity) {
      where.entity = String(req.query.entity).toUpperCase();
    }
    if (req.query.action) {
      where.action = String(req.query.action).toUpperCase();
    }

    const logs = await prisma.auditLog.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            companyName: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: limit
    });

    return res.status(200).json({
      success: true,
      data: logs
    });
  } catch (error) {
    console.error('Failed to fetch audit logs:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch audit logs'
    });
  }
};

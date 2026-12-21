const {
  getNotifications,
  getUnreadNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
} = require('../services/notificationService');
const prisma = require('../config/prisma');

// GET ALL NOTIFICATIONS
exports.getAllNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = (page - 1) * limit;

    const result = await getNotifications(userId, limit, offset);

    return res.status(200).json({
      success: true,
      data: result.notifications,
      pagination: {
        total: result.total,
        page,
        limit,
        pages: Math.ceil(result.total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch notifications',
    });
  }
};

// GET UNREAD NOTIFICATIONS
exports.getUnreadNotificationsCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const count = await getUnreadCount(userId);
    const notifications = await getUnreadNotifications(userId);

    return res.status(200).json({
      success: true,
      unreadCount: count,
      notifications,
    });
  } catch (error) {
    console.error('Error fetching unread notifications:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch unread notifications',
    });
  }
};

// MARK NOTIFICATION AS READ (Ownership enforced)
exports.markNotificationAsRead = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID',
      });
    }

    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    if (existing.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const notification = await markAsRead(id);

    return res.status(200).json({
      success: true,
      data: notification,
      message: 'Notification marked as read',
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to mark notification as read',
    });
  }
};

// MARK ALL NOTIFICATIONS AS READ
exports.markAllNotificationsAsRead = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await markAllAsRead(userId);

    return res.status(200).json({
      success: true,
      data: result,
      message: 'All notifications marked as read',
    });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to mark all notifications as read',
    });
  }
};

// DELETE NOTIFICATION (Ownership enforced)
exports.deleteNotificationById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID',
      });
    }

    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    if (existing.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const notification = await deleteNotification(id);

    return res.status(200).json({
      success: true,
      data: notification,
      message: 'Notification deleted',
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete notification',
    });
  }
};

// DELETE ALL NOTIFICATIONS
exports.deleteAllNotificationsForUser = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await deleteAllNotifications(userId);

    return res.status(200).json({
      success: true,
      data: result,
      message: 'All notifications deleted',
    });
  } catch (error) {
    console.error('Error deleting all notifications:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete all notifications',
    });
  }
};

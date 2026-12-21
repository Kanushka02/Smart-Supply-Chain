const prisma = require('../config/prisma');
const redis = require('../config/redis');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { orderQueue } = require('../config/queue');
const { createAuditLog } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { evaluateAndTriggerStockAlert } = require('../services/alertService');

const PRODUCTS_CACHE_KEY_PREFIX = '/api/products';

const invalidateProductsCache = async () => {
  try {
    if (redis.isReady === false) return;
    const keys = await redis.keys(`${PRODUCTS_CACHE_KEY_PREFIX}*`);
    if (keys.length > 0) {
      await redis.del(keys);
    }
  } catch (error) {
    console.error('Failed to invalidate products cache', error);
  }
};

// CREATE ORDER
exports.createOrder = async (req, res) => {
  try {
    const productId = Number(req.body.productId);
    const quantity = Number(req.body.quantity);
    const userId = req.user.id;

    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({
        message: 'Valid productId is required'
      });
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({
        message: 'Quantity must be a positive whole number'
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId }
    });

    if (!product) {
      return res.status(404).json({
        message: 'Product not found'
      });
    }

    if (product.stock < quantity) {
      return res.status(400).json({
        message: `Insufficient stock. Only ${product.stock} unit(s) available.`
      });
    }

    // Atomic transaction: create order and decrement stock together
    const { order, updatedProduct, totalPrice } = await prisma.$transaction(
      async (tx) => {
        const freshProduct = await tx.product.findUnique({
          where: { id: productId }
        });

        if (!freshProduct || freshProduct.stock < quantity) {
          throw new Error('INSUFFICIENT_STOCK');
        }

        const calculatedTotal = freshProduct.price * quantity;

        const newOrder = await tx.order.create({
          data: {
            userId,
            productId,
            quantity,
            totalPrice: calculatedTotal
          }
        });

        const updated = await tx.product.update({
          where: { id: productId },
          data: {
            stock: {
              decrement: quantity
            }
          }
        });

        return {
          order: newOrder,
          updatedProduct: updated,
          totalPrice: calculatedTotal
        };
      }
    );

    await invalidateProductsCache();

    const orderWithDetails = await prisma.order.findUnique({
      where: { id: order.id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true
          }
        },
        product: true
      }
    });

    const io = req.app.get('io');

    if (io) {
      io.to('role-admin').emit('order:created', orderWithDetails);
      io.to(`user-${userId}`).emit('order:created', orderWithDetails);

      io.emit('inventory:updated', {
        product: updatedProduct,
        productId: updatedProduct.id,
        stock: updatedProduct.stock
      });

      io.to('role-admin').emit('dashboard:updated', {
        reason: 'order_created',
        orderId: order.id,
        productId: updatedProduct.id,
        totalPrice
      });
    }

    try {
      await createAuditLog({
        userId: req.user.id,
        action: 'CREATE',
        entity: 'ORDER',
        entityId: order.id,
        description: `Created order ${order.id}`
      });
    } catch (auditError) {
      console.error('Failed to write order create audit log', auditError);
    }

    try {
      await orderQueue.add(
        'process-order-events',
        {
          orderId: order.id,
          userId: user.id,
          userEmail: user.email,
          userName: user.name,
          productId: product.id,
          productName: product.name,
          quantity,
          totalPrice
        },
        {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 5000
          },
          removeOnComplete: 100,
          removeOnFail: 500,
          jobId: `order-${order.id}`
        }
      );
    } catch (queueError) {
      console.error('Failed to enqueue order job:', queueError.message);
    }

    try {
      const supplierNotification = await createNotification(
        userId,
        'Order Created Successfully',
        `Your order for ${product.name} (Qty: ${quantity}) has been created.`,
        'SUCCESS'
      );

      if (io) {
        io.to(`user-${userId}`).emit('notification', supplierNotification);
      }

      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN' }
      });

      for (const admin of admins) {
        const adminNotification = await createNotification(
          admin.id,
          'New Order Received',
          `${user.name} created a new order for ${product.name} (Qty: ${quantity}).`,
          'INFO'
        );

        if (io) {
          io.to(`user-${admin.id}`).emit('notification', adminNotification);
        }
      }
    } catch (notificationError) {
      console.error('Failed to create/emit notifications:', notificationError);
    }

    // Proactive AI demand forecasting & automated shortage alert dispatch
    try {
      await evaluateAndTriggerStockAlert(updatedProduct, io);
    } catch (stockAlertError) {
      console.error('Failed to evaluate AI stock alert:', stockAlertError.message);
    }

    return res.status(201).json(orderWithDetails || order);
  } catch (error) {
    console.error(error);

    if (error.message === 'INSUFFICIENT_STOCK') {
      return res.status(400).json({
        message: 'Insufficient stock'
      });
    }

    return res.status(500).json({
      message: 'Failed to create order'
    });
  }
};

// GET ALL ORDERS
exports.getAllOrders = async (req, res) => {
  try {
    const include = {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      },
      product: true
    };

    const orders =
      req.user.role === 'ADMIN'
        ? await prisma.order.findMany({
            include,
            orderBy: { createdAt: 'desc' }
          })
        : await prisma.order.findMany({
            where: {
              userId: req.user.id
            },
            include,
            orderBy: { createdAt: 'desc' }
          });

    return res.status(200).json(orders);
  } catch {
    return res.status(500).json({
      message: 'Failed to fetch orders'
    });
  }
};

// GET ORDER BY ID
exports.getOrderById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Invalid order ID'
      });
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true
          }
        },
        product: true
      }
    });

    if (!order) {
      return res.status(404).json({
        message: 'Order not found'
      });
    }

    if (req.user.role !== 'ADMIN' && order.userId !== req.user.id) {
      return res.status(403).json({
        message: 'Access denied'
      });
    }

    return res.status(200).json(order);
  } catch {
    return res.status(500).json({
      message: 'Failed to fetch order'
    });
  }
};

exports.getOrdersByUser = async (req, res) => {
  try {
    const requestedUserId = Number.parseInt(req.params.userId, 10);

    if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
      return res.status(400).json({
        message: 'Invalid user ID'
      });
    }

    if (req.user.role !== 'ADMIN' && requestedUserId !== req.user.id) {
      return res.status(403).json({
        message: 'Access denied'
      });
    }

    const orders = await prisma.order.findMany({
      where: {
        userId: requestedUserId
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        product: true
      },
      orderBy: { createdAt: 'desc' }
    });

    return successResponse(res, 'Orders fetched', orders);
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

exports.updateOrder = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Invalid order ID'
      });
    }

    const { quantity, productId, userId } = req.body;

    const existingOrder = await prisma.order.findUnique({
      where: { id }
    });

    if (!existingOrder) {
      return res.status(404).json({
        message: 'Order not found'
      });
    }

    const nextProductId = productId ? Number(productId) : existingOrder.productId;
    const nextUserId = userId ? Number(userId) : existingOrder.userId;
    const nextQuantity =
      quantity !== undefined ? Number(quantity) : existingOrder.quantity;

    if (!Number.isInteger(nextQuantity) || nextQuantity <= 0) {
      return res.status(400).json({
        message: 'Quantity must be a positive whole number'
      });
    }

    const product = await prisma.product.findUnique({
      where: { id: nextProductId }
    });

    if (!product) {
      return res.status(404).json({
        message: 'Product not found'
      });
    }

    const totalPrice = product.price * nextQuantity;

    const updatedOrder = await prisma.order.update({
      where: { id },
      data: {
        userId: nextUserId,
        productId: nextProductId,
        quantity: nextQuantity,
        totalPrice
      }
    });

    return res.status(200).json(updatedOrder);
  } catch {
    return res.status(500).json({
      message: 'Failed to update order'
    });
  }
};

// DELETE ORDER (Restores product inventory atomically)
exports.deleteOrder = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Invalid order ID'
      });
    }

    const existingOrder = await prisma.order.findUnique({
      where: { id }
    });

    if (!existingOrder) {
      return res.status(404).json({
        message: 'Order not found'
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.order.delete({
        where: { id }
      });

      await tx.product.update({
        where: { id: existingOrder.productId },
        data: {
          stock: {
            increment: existingOrder.quantity
          }
        }
      });
    });

    await invalidateProductsCache();

    try {
      await createAuditLog({
        userId: req.user.id,
        action: 'DELETE',
        entity: 'ORDER',
        entityId: id,
        description: `Deleted order ${id} and restored ${existingOrder.quantity} unit(s)`
      });
    } catch (auditError) {
      console.error('Failed to write order delete audit log', auditError);
    }

    return res.status(200).json({
      message: 'Order deleted successfully'
    });
  } catch {
    return res.status(500).json({
      message: 'Failed to delete order'
    });
  }
};

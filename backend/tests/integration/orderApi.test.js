const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../../src/config/prisma', () => ({
  user: {
    findUnique: jest.fn(),
    findMany: jest.fn()
  },
  product: {
    findUnique: jest.fn(),
    update: jest.fn()
  },
  order: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    delete: jest.fn()
  },
  notification: {
    create: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn()
  },
  $transaction: jest.fn()
}));

jest.mock('../../src/config/redis', () => ({
  isReady: true,
  get: jest.fn(),
  set: jest.fn(),
  keys: jest.fn(),
  del: jest.fn()
}));

jest.mock('../../src/config/queue', () => ({
  connection: { quit: jest.fn() },
  orderQueue: {
    add: jest.fn(),
    close: jest.fn()
  }
}));

jest.mock('../../src/services/auditService', () => ({
  createAuditLog: jest.fn()
}));

jest.mock('../../src/services/alertService', () => ({
  evaluateAndTriggerStockAlert: jest.fn()
}));

const app = require('../../src/app');
const prisma = require('../../src/config/prisma');
const redis = require('../../src/config/redis');
const { orderQueue } = require('../../src/config/queue');
const { evaluateAndTriggerStockAlert } = require('../../src/services/alertService');

const tokenFor = (role = 'SUPPLIER', id = 2) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET);

describe('Order API QA Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    redis.keys.mockResolvedValue(['/api/products?limit=100']);
    redis.del.mockResolvedValue(1);
    orderQueue.add.mockResolvedValue({});
    evaluateAndTriggerStockAlert.mockResolvedValue(undefined);
    prisma.user.findMany.mockResolvedValue([]);
    prisma.notification.create.mockResolvedValue({ id: 1, title: 'Order Created' });
  });

  describe('POST /api/orders', () => {
    it('creates an order atomically, decrements stock, computes totalPrice, and invalidates product cache', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 2,
        name: 'Ceylon Exports',
        email: 'supplier@smartchain.io',
        role: 'SUPPLIER'
      });

      prisma.product.findUnique.mockResolvedValue({
        id: 1,
        name: 'Ceylon Alba Cinnamon (1kg)',
        price: 4800,
        stock: 20
      });

      const createdOrder = {
        id: 15,
        userId: 2,
        productId: 1,
        quantity: 3,
        totalPrice: 14400
      };

      const updatedProduct = {
        id: 1,
        name: 'Ceylon Alba Cinnamon (1kg)',
        price: 4800,
        stock: 17
      };

      prisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          product: {
            findUnique: jest.fn().mockResolvedValue({
              id: 1,
              name: 'Ceylon Alba Cinnamon (1kg)',
              price: 4800,
              stock: 20
            }),
            update: jest.fn().mockResolvedValue(updatedProduct)
          },
          order: {
            create: jest.fn().mockResolvedValue(createdOrder)
          }
        };
        return callback(tx);
      });

      prisma.order.findUnique.mockResolvedValue({
        ...createdOrder,
        user: {
          id: 2,
          name: 'Ceylon Exports',
          email: 'supplier@smartchain.io',
          role: 'SUPPLIER'
        },
        product: updatedProduct
      });

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${tokenFor('SUPPLIER', 2)}`)
        .send({ productId: 1, quantity: 3 });

      expect(response.status).toBe(201);
      expect(response.body.totalPrice).toBe(14400);
      expect(redis.keys).toHaveBeenCalledWith('/api/products*');
      expect(redis.del).toHaveBeenCalledWith(['/api/products?limit=100']);
      expect(orderQueue.add).toHaveBeenCalledWith(
        'process-order-events',
        expect.objectContaining({
          orderId: 15,
          totalPrice: 14400,
          quantity: 3
        }),
        expect.any(Object)
      );
      expect(evaluateAndTriggerStockAlert).toHaveBeenCalledWith(updatedProduct, undefined);
    });

    it('rejects zero or negative order quantities with 400 Bad Request', async () => {
      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${tokenFor('SUPPLIER', 2)}`)
        .send({ productId: 1, quantity: -5 });

      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/positive whole number/i);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects orders exceeding available stock with 400', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 2,
        name: 'Ceylon Exports',
        email: 'supplier@smartchain.io'
      });
      prisma.product.findUnique.mockResolvedValue({
        id: 1,
        name: 'Ceylon Alba Cinnamon (1kg)',
        price: 4800,
        stock: 4
      });

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${tokenFor('SUPPLIER', 2)}`)
        .send({ productId: 1, quantity: 10 });

      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/Insufficient stock/i);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /api/orders/:id', () => {
    it('deletes order, restores stock, and invalidates cache for ADMIN', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 15,
        productId: 1,
        quantity: 3
      });

      const txDelete = jest.fn().mockResolvedValue({});
      const txUpdate = jest.fn().mockResolvedValue({});
      prisma.$transaction.mockImplementation(async (callback) =>
        callback({
          order: { delete: txDelete },
          product: { update: txUpdate }
        })
      );

      const response = await request(app)
        .delete('/api/orders/15')
        .set('Authorization', `Bearer ${tokenFor('ADMIN', 1)}`);

      expect(response.status).toBe(200);
      expect(txDelete).toHaveBeenCalledWith({ where: { id: 15 } });
      expect(txUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { stock: { increment: 3 } }
      });
      expect(redis.del).toHaveBeenCalled();
    });

    it('forbids suppliers from deleting orders with 403', async () => {
      const response = await request(app)
        .delete('/api/orders/15')
        .set('Authorization', `Bearer ${tokenFor('SUPPLIER', 2)}`);

      expect(response.status).toBe(403);
    });
  });
});

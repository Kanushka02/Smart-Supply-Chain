require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');

const DEMO_USERS = [
  {
    name: 'Kanushka Admin',
    email: 'admin@smartchain.io',
    role: 'ADMIN',
    companyName: 'SmartChain Global Ops',
    phone: '+94 77 100 2001',
    isActive: true,
    passwordKey: 'admin'
  },
  {
    name: 'Nethmi Perera',
    email: 'operations@smartchain.io',
    role: 'ADMIN',
    companyName: 'SmartChain APAC Logistics',
    phone: '+94 77 100 2002',
    isActive: true,
    passwordKey: 'admin'
  },
  {
    name: 'Ceylon Exports',
    email: 'supplier@smartchain.io',
    role: 'SUPPLIER',
    companyName: 'Ceylon Spice & Botanicals Pvt Ltd',
    phone: '+94 71 220 4400',
    isActive: true,
    passwordKey: 'supplier'
  },
  {
    name: 'Lanka Packaging Co',
    email: 'packaging@smartchain.io',
    role: 'SUPPLIER',
    companyName: 'Colombo Industrial Packaging Ltd',
    phone: '+94 71 330 5500',
    isActive: true,
    passwordKey: 'supplier'
  },
  {
    name: 'Kandy Warehousing Tech',
    email: 'electronics@smartchain.io',
    role: 'SUPPLIER',
    companyName: 'Kandy Smart Logistics Hardware',
    phone: '+94 71 440 6600',
    isActive: true,
    passwordKey: 'supplier'
  }
];

const DEMO_PRODUCTS = [
  // Supplier 1: Ceylon Exports
  {
    name: 'Ceylon Alba Cinnamon (1kg)',
    description: 'Export-grade Alba cinnamon quills vacuum-packed in foil-lined pouches for EU and US buyers.',
    price: 4800,
    stock: 8,
    image: '/images/products/cinnamon.jpg',
    supplierEmail: 'supplier@smartchain.io',
    monthlyDemandPattern: [12, 14, 15, 16, 14, 18, 20, 22, 24, 26, 30, 34]
  },
  {
    name: 'Organic Black Peppercorns (5kg)',
    description: 'Single-estate sun-dried whole black peppercorns graded for wholesale food-service distribution.',
    price: 5100,
    stock: 6,
    image: '/images/products/pepper.jpg',
    supplierEmail: 'supplier@smartchain.io',
    monthlyDemandPattern: [10, 12, 11, 14, 16, 15, 19, 21, 22, 25, 28, 31]
  },
  {
    name: 'Cardamom Green Pods Grade-A',
    description: 'Aromatic bold green cardamom pods (>7mm) sorted for pharmaceutical and culinary buyers.',
    price: 6200,
    stock: 58,
    image: '/images/products/cardamom.jpg',
    supplierEmail: 'supplier@smartchain.io',
    monthlyDemandPattern: [6, 7, 8, 7, 9, 8, 10, 11, 10, 12, 14, 15]
  },
  {
    name: 'Pure Ceylon Clove Buds (2kg)',
    description: 'High-oil whole hand-picked clove buds in moisture-sealed kraft tins for global dispatch.',
    price: 4450,
    stock: 19,
    image: '/images/products/cloves.jpg',
    supplierEmail: 'supplier@smartchain.io',
    monthlyDemandPattern: [8, 9, 10, 11, 10, 12, 13, 15, 16, 18, 21, 24]
  },

  // Supplier 2: Lanka Packaging Co
  {
    name: 'Corrugated Export Boxes (20pk)',
    description: 'Heavy-duty double-wall 5-ply shipping cartons rated for 30kg international air & sea freight.',
    price: 3400,
    stock: 240,
    image: '/images/products/boxes.jpg',
    supplierEmail: 'packaging@smartchain.io',
    monthlyDemandPattern: [14, 15, 18, 16, 20, 19, 22, 25, 24, 28, 30, 32]
  },
  {
    name: 'Thermal Barcode Labels (5000ct)',
    description: 'Weatherproof 4x6 direct-thermal shipping and GS1 warehouse SKU labels for high-speed printers.',
    price: 2600,
    stock: 22,
    image: '/images/products/labels.jpg',
    supplierEmail: 'packaging@smartchain.io',
    monthlyDemandPattern: [9, 11, 12, 13, 14, 16, 17, 19, 20, 22, 25, 27]
  },
  {
    name: 'Industrial Pallet Wrap (500m)',
    description: '80-gauge high-tensile cast stretch film rolls for tear-resistant pallet stabilization.',
    price: 1950,
    stock: 165,
    image: '/images/products/pallet-wrap.jpg',
    supplierEmail: 'packaging@smartchain.io',
    monthlyDemandPattern: [11, 12, 13, 14, 15, 16, 18, 18, 20, 21, 23, 25]
  },
  {
    name: 'Kraft Vacuum Export Pouches (100ct)',
    description: 'Food-safe barrier laminated stand-up zip pouches with heat-sealable tear notches.',
    price: 2250,
    stock: 9,
    image: '/images/products/kraft-pouches.jpg',
    supplierEmail: 'packaging@smartchain.io',
    monthlyDemandPattern: [13, 14, 16, 15, 17, 19, 21, 23, 25, 27, 29, 32]
  },

  // Supplier 3: Kandy Warehousing Tech
  {
    name: 'Wireless 2D Barcode Scanner',
    description: 'Industrial Bluetooth & 2.4GHz omnidirectional QR/EAN warehouse scanner with charging cradle.',
    price: 14500,
    stock: 18,
    image: '/images/products/barcode-scanner.jpg',
    supplierEmail: 'electronics@smartchain.io',
    monthlyDemandPattern: [3, 4, 4, 5, 6, 6, 7, 8, 9, 11, 13, 15]
  },
  {
    name: 'RFID Smart Pallet Tags (50pk)',
    description: 'Passive UHF Gen2 asset tracking transponders readable up to 12 meters through dock portals.',
    price: 8900,
    stock: 110,
    image: '/images/products/rfid-tags.jpg',
    supplierEmail: 'electronics@smartchain.io',
    monthlyDemandPattern: [5, 6, 6, 7, 8, 8, 9, 10, 10, 12, 14, 15]
  },
  {
    name: 'Digital Warehouse Scale (150kg)',
    description: 'Stainless-steel IP65 industrial bench & floor scale with RS-232 ERP telemetry output.',
    price: 28500,
    stock: 7,
    image: '/images/products/warehouse-scale.jpg',
    supplierEmail: 'electronics@smartchain.io',
    monthlyDemandPattern: [2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 10, 12]
  },
  {
    name: 'Cold-Chain IoT Temp Sensor',
    description: 'Real-time BLE temperature and humidity logger (-30C to +70C) for perishable freight containers.',
    price: 11200,
    stock: 42,
    image: '/images/products/iot-sensor.jpg',
    supplierEmail: 'electronics@smartchain.io',
    monthlyDemandPattern: [4, 5, 5, 6, 7, 7, 8, 9, 10, 11, 13, 14]
  }
];

function build2026Date(monthIndexZeroBased, dayOfMonth, hour = 10) {
  return new Date(Date.UTC(2026, monthIndexZeroBased, dayOfMonth, hour, 30, 0));
}

async function seed() {
  console.log('Seeding full 2026 SmartChain ERP showcase dataset...');

  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const supplierPassword = await bcrypt.hash('Supplier@123', 10);

  const userByEmail = {};
  for (const u of DEMO_USERS) {
    const hashedPassword =
      u.passwordKey === 'admin' ? adminPassword : supplierPassword;

    const saved = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        role: u.role,
        companyName: u.companyName,
        phone: u.phone,
        isActive: u.isActive,
        password: hashedPassword
      },
      create: {
        name: u.name,
        email: u.email,
        password: hashedPassword,
        role: u.role,
        companyName: u.companyName,
        phone: u.phone,
        isActive: u.isActive
      }
    });

    userByEmail[u.email] = saved;
  }

  // Clear existing transactional demo records cleanly in FK order when refreshing 2026 showcase
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.order.deleteMany(),
    prisma.product.deleteMany()
  ]);

  const createdProducts = [];
  for (let i = 0; i < DEMO_PRODUCTS.length; i += 1) {
    const item = DEMO_PRODUCTS[i];
    const owner = userByEmail[item.supplierEmail];

    const product = await prisma.product.create({
      data: {
        name: item.name,
        description: item.description,
        price: item.price,
        stock: item.stock,
        image: item.image,
        supplierId: owner.id,
        createdAt: build2026Date(0, Math.min(28, 2 + i), 8)
      }
    });

    createdProducts.push({
      ...product,
      supplierEmail: item.supplierEmail,
      monthlyDemandPattern: item.monthlyDemandPattern
    });
  }

  // Seed full 12-month (Jan-Dec 2026) historical purchase orders across suppliers
  const supplierEmails = [
    'supplier@smartchain.io',
    'packaging@smartchain.io',
    'electronics@smartchain.io'
  ];

  const orderRows = [];
  const auditRows = [];

  // Product creation audit logs
  const adminPrimary = userByEmail['admin@smartchain.io'];
  const adminOps = userByEmail['operations@smartchain.io'];

  for (const prod of createdProducts) {
    const owner = userByEmail[prod.supplierEmail];
    auditRows.push({
      userId: owner.id,
      action: 'CREATE',
      entity: 'PRODUCT',
      entityId: prod.id,
      description: `Registered catalog SKU ${prod.name} (Initial stock: ${prod.stock})`,
      createdAt: prod.createdAt
    });
  }

  // Generate 72 realistic orders distributed across Jan 2026 -> Dec 2026 (6 orders/month)
  for (let month = 0; month < 12; month += 1) {
    for (let idx = 0; idx < 6; idx += 1) {
      const product = createdProducts[(month * 2 + idx * 2) % createdProducts.length];
      // Attribute primary orders to the supplier that owns the product or rotating B2B buyer
      const buyerEmail =
        idx % 2 === 0
          ? product.supplierEmail
          : supplierEmails[(month + idx) % supplierEmails.length];
      const buyer = userByEmail[buyerEmail];
      const quantity = product.monthlyDemandPattern[month];
      const totalPrice = Number((product.price * quantity).toFixed(2));
      const orderDate = build2026Date(month, 4 + idx * 4, 9 + idx);

      orderRows.push({
        userId: buyer.id,
        productId: product.id,
        quantity,
        totalPrice,
        createdAt: orderDate
      });
    }
  }

  // Ensure Ceylon Exports (demo login supplier@smartchain.io) has rich recent Nov/Dec orders across its SKUs
  const ceylonUser = userByEmail['supplier@smartchain.io'];
  const ceylonProducts = createdProducts.filter(
    (p) => p.supplierEmail === 'supplier@smartchain.io'
  );
  for (const prod of ceylonProducts) {
    orderRows.push({
      userId: ceylonUser.id,
      productId: prod.id,
      quantity: prod.monthlyDemandPattern[10],
      totalPrice: Number((prod.price * prod.monthlyDemandPattern[10]).toFixed(2)),
      createdAt: build2026Date(10, 14, 15)
    });
    orderRows.push({
      userId: ceylonUser.id,
      productId: prod.id,
      quantity: prod.monthlyDemandPattern[11],
      totalPrice: Number((prod.price * prod.monthlyDemandPattern[11]).toFixed(2)),
      createdAt: build2026Date(11, 18, 16)
    });
  }

  const createdOrders = [];
  for (const row of orderRows) {
    const order = await prisma.order.create({ data: row });
    createdOrders.push(order);
  }

  // Record audit trail for latest 16 orders + stock restock updates
  const latestOrders = createdOrders.slice(-16);
  for (const ord of latestOrders) {
    const matchingProduct = createdProducts.find((p) => p.id === ord.productId);
    auditRows.push({
      userId: ord.userId,
      action: 'CREATE',
      entity: 'ORDER',
      entityId: ord.id,
      description: `Atomic order #${ord.id} for ${matchingProduct?.name || 'SKU'} (Qty: ${ord.quantity})`,
      createdAt: ord.createdAt
    });
  }

  auditRows.push({
    userId: adminOps.id,
    action: 'UPDATE',
    entity: 'PRODUCT',
    entityId: createdProducts[4].id,
    description: 'Updated warehouse safety stock threshold for Corrugated Export Boxes (20pk)',
    createdAt: build2026Date(11, 19, 11)
  });

  await prisma.auditLog.createMany({ data: auditRows });

  // Notifications for Admin and Suppliers across all UI tabs (CRITICAL, WARNING, INFO, SUCCESS)
  const notifications = [
    {
      userId: adminPrimary.id,
      title: 'Critical Stock Shortage: Ceylon Alba Cinnamon (1kg)',
      message: 'Stock dropped to 8 units while Q4 demand trend averages 34 units/month.',
      type: 'CRITICAL',
      isRead: false,
      createdAt: build2026Date(11, 20, 9)
    },
    {
      userId: adminPrimary.id,
      title: 'Critical Stock Shortage: Organic Black Peppercorns (5kg)',
      message: 'Only 6 units remaining in Colombo hub. Immediate supplier restock advised.',
      type: 'CRITICAL',
      isRead: false,
      createdAt: build2026Date(11, 20, 9)
    },
    {
      userId: adminPrimary.id,
      title: 'Potential Stock Shortage: Thermal Barcode Labels (5000ct)',
      message: 'Available stock (14 units) trails forecasted Jan demand.',
      type: 'WARNING',
      isRead: false,
      createdAt: build2026Date(11, 19, 16)
    },
    {
      userId: adminPrimary.id,
      title: '2026 Full-Year Demo Workspace Ready',
      message: '12 SKUs across 3 verified suppliers and 80 historical orders loaded for QA & showcase.',
      type: 'INFO',
      isRead: false,
      createdAt: build2026Date(11, 18, 12)
    },
    {
      userId: adminPrimary.id,
      title: 'Bulk Q4 Export Order Settled',
      message: 'Ceylon Exports fulfillment batch verified cleanly via atomic stock lock.',
      type: 'SUCCESS',
      isRead: true,
      createdAt: build2026Date(11, 15, 14)
    },
    {
      userId: ceylonUser.id,
      title: 'Critical Shortage Alert: Ceylon Alba Cinnamon (1kg)',
      message: 'Your inventory has 8 units left against high Q4 holiday demand.',
      type: 'CRITICAL',
      isRead: false,
      createdAt: build2026Date(11, 20, 9)
    },
    {
      userId: ceylonUser.id,
      title: 'Low Stock Advisory: Pure Ceylon Clove Buds (2kg)',
      message: 'Current inventory is 19 units. Schedule production batch before January peak.',
      type: 'WARNING',
      isRead: false,
      createdAt: build2026Date(11, 19, 11)
    },
    {
      userId: ceylonUser.id,
      title: 'Order Confirmed & Inventory Synced',
      message: 'Recent December wholesale purchase orders processed with Redis cache invalidation.',
      type: 'SUCCESS',
      isRead: false,
      createdAt: build2026Date(11, 18, 16)
    },
    {
      userId: userByEmail['packaging@smartchain.io'].id,
      title: 'Critical Shortage: Kraft Vacuum Export Pouches (100ct)',
      message: 'Stock fell to 9 packs. High demand detected across spice exporters.',
      type: 'CRITICAL',
      isRead: false,
      createdAt: build2026Date(11, 20, 10)
    },
    {
      userId: userByEmail['electronics@smartchain.io'].id,
      title: 'Critical Shortage: Digital Warehouse Scale (150kg)',
      message: 'Only 7 units left in Kandy depot ahead of January fulfillment.',
      type: 'CRITICAL',
      isRead: false,
      createdAt: build2026Date(11, 20, 10)
    }
  ];

  await prisma.notification.createMany({ data: notifications });

  console.log(
    `2026 seed complete: ${DEMO_USERS.length} users, ${createdProducts.length} products, ${createdOrders.length} orders, ${auditRows.length} audit logs, ${notifications.length} notifications.`
  );
}

seed()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

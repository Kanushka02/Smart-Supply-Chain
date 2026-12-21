const prisma = require('../config/prisma');
const bcrypt = require('bcryptjs');

const ALLOWED_ROLES = new Set(['ADMIN', 'SUPPLIER']);

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  companyName: true,
  phone: true,
  isActive: true,
  createdAt: true,
  updatedAt: true
};

const normalizeRole = (role, fallback = 'SUPPLIER') => {
  const normalizedRole = String(role || fallback).toUpperCase();

  return ALLOWED_ROLES.has(normalizedRole) ? normalizedRole : fallback;
};

// CREATE USER
exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role, companyName, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: 'Name, email, and password are required'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    });

    if (existingUser) {
      return res.status(400).json({
        message: 'User with this email already exists'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: normalizeRole(role),
        companyName: companyName ? String(companyName).trim() : null,
        phone: phone ? String(phone).trim() : null
      },
      select: USER_SELECT
    });

    return res.status(201).json(user);
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: 'Failed to create user'
    });
  }
};

// GET ALL USERS
exports.getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: USER_SELECT,
      orderBy: { createdAt: 'desc' }
    });

    return res.status(200).json(users);
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: 'Failed to fetch users'
    });
  }
};

// GET USER BY ID
exports.getUserById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Invalid user ID'
      });
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: USER_SELECT
    });

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    return res.status(200).json(user);
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: 'Failed to fetch user'
    });
  }
};

// UPDATE USER
exports.updateUser = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Invalid user ID'
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!existingUser) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const { name, email, password, role, companyName, phone, isActive } = req.body;

    const data = {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(email !== undefined ? { email: String(email).trim().toLowerCase() } : {}),
      ...(role !== undefined ? { role: normalizeRole(role) } : {}),
      ...(companyName !== undefined
        ? { companyName: companyName ? String(companyName).trim() : null }
        : {}),
      ...(phone !== undefined ? { phone: phone ? String(phone).trim() : null } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {})
    };

    if (password) {
      data.password = await bcrypt.hash(password, 10);
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data,
      select: USER_SELECT
    });

    return res.status(200).json(updatedUser);
  } catch (error) {
    console.error(error);

    if (error.code === 'P2002') {
      return res.status(400).json({
        message: 'Another account already uses this email address'
      });
    }

    return res.status(500).json({
      message: 'Failed to update user'
    });
  }
};

// DELETE USER
exports.deleteUser = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Invalid user ID'
      });
    }

    if (req.user?.id === id) {
      return res.status(400).json({
        message: 'You cannot delete your own active administrator account'
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!existingUser) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    await prisma.user.delete({
      where: { id }
    });

    return res.status(200).json({
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error(error);

    if (error.code === 'P2003') {
      return res.status(400).json({
        message: 'Cannot delete user with existing orders or audit history. Deactivate the account instead.'
      });
    }

    return res.status(500).json({
      message: 'Failed to delete user'
    });
  }
};

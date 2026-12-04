import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/index.js';
import { UserRole } from '@geo-estate/shared-types';
import { authenticate, getJwtSecret } from '../middleware/auth.js';

export const authRouter = Router();

// Register
authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password, fullName, role = 'END_USER', phone, sessionId, session_id } = req.body;

    if (!email || !password || !fullName) {
      return res.status(400).json({ error: 'Email, password, and fullName are required' });
    }

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    if (role === 'ADMIN') {
      return res.status(403).json({
        error: 'Forbidden: Bạn không thể tự đăng ký tài khoản với quyền Quản trị viên (ADMIN).'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const validRole: UserRole = role === 'SELLER' ? 'SELLER' : 'END_USER';

    const insertRes = await db.query(
      `INSERT INTO users (email, password_hash, full_name, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, full_name as "fullName", role, phone, created_at as "createdAt"`,
      [email, passwordHash, fullName, validRole, phone || null]
    );

    const user = insertRes.rows[0];

    // Guest-to-User Interaction History Migration
    const effectiveSessionId = sessionId || session_id;
    if (effectiveSessionId) {
      try {
        await db.query(
          'UPDATE user_interactions SET user_id = $1 WHERE session_id = $2 AND user_id IS NULL',
          [user.id, effectiveSessionId]
        );
      } catch (err) {
        console.warn('[Session Migration Error on Register]:', err);
      }
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.fullName },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    return res.status(201).json({ user, token });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Login
authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password, sessionId, session_id } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const queryRes = await db.query(
      `SELECT id, email, password_hash, full_name as "fullName", role, phone, created_at as "createdAt"
       FROM users WHERE email = $1`,
      [email]
    );

    if (queryRes.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = queryRes.rows[0];
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    delete user.password_hash;

    // Guest-to-User Interaction History Migration
    const effectiveSessionId = sessionId || session_id;
    if (effectiveSessionId) {
      try {
        await db.query(
          'UPDATE user_interactions SET user_id = $1 WHERE session_id = $2 AND user_id IS NULL',
          [user.id, effectiveSessionId]
        );
      } catch (err) {
        console.warn('[Session Migration Error on Login]:', err);
      }
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.fullName },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    return res.json({ user, token });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Profile / Current User
authRouter.get('/me', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const queryRes = await db.query(
      `SELECT id, email, full_name as "fullName", role, phone, avatar_url as "avatarUrl", created_at as "createdAt"
       FROM users WHERE id = $1`,
      [userId]
    );

    if (queryRes.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json({ user: queryRes.rows[0] });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

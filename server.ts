import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { LaunchpadStore, toPublicUser, verifyPassword, type StoredUser } from './server/store.ts';
import {
  canApproveInvestments,
  canEditSettings,
  canManageProducts,
  canSubmitInvestment,
} from './src/domain/intelligence.ts';

interface AuthRequest extends Request {
  user?: StoredUser;
  authToken?: string;
}

const store = new LaunchpadStore();

// Strict 2-role schemas: ONLY 'owner' and 'investor'
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['owner', 'investor']).default('investor'),
  organization: z.string().trim().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
});

const demoRoleSchema = z.object({
  role: z.enum(['owner', 'investor']),
});

const productCreateSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required'),
  sku: z.string().trim().min(2, 'SKU is required'),
  categoryId: z.string().min(1, 'Category is required'),
  manufacturer: z.string().trim().min(2, 'Manufacturer or brand is required'),
  tagline: z.string().trim().min(4, 'Add a brief launch summary'),
  specs: z.string().trim().min(3, 'Add key product specifications'),
  manufacturingCost: z.coerce.number().positive('Manufacturing cost must be > 0'),
  retailPrice: z.coerce.number().positive('Retail price must be > 0'),
  plannedUnits: z.coerce.number().int().positive('Planned units must be a positive integer'),
  fundingTarget: z.coerce.number().positive('Funding target must be > 0'),
  minTicket: z.coerce.number().positive('Minimum investment must be > 0'),
  equityOfferedPct: z.coerce.number().min(0.5).max(80),
  projectedRoiPct: z.coerce.number().min(1).max(200),
  launchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  fundingDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  imageUrl: z.string().optional(),
});

const productUpdateSchema = productCreateSchema.partial();

const investmentCreateSchema = z.object({
  productId: z.string().min(1, 'Product is required'),
  amount: z.coerce.number().positive('Investment amount must be greater than 0'),
  instrument: z.enum(['equity', 'revenue_share', 'preorder_batch']),
  note: z.string().trim().max(400).optional(),
});

const investmentDeclineSchema = z.object({
  reason: z.string().trim().min(2, 'Provide a brief reason for declining'),
});

const settingsUpdateSchema = z.object({
  workspaceName: z.string().trim().min(2).optional(),
  workspaceLocation: z.string().trim().min(2).optional(),
  defaultMinTicket: z.coerce.number().min(100).max(500000).optional(),
  closingSoonPctThreshold: z.coerce.number().min(50).max(99).optional(),
  maxOversubscriptionPct: z.coerce.number().min(100).max(200).optional(),
  autoCloseAtTarget: z.boolean().optional(),
});

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = store.getUserByToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}

function sendZodError(res: Response, error: z.ZodError): void {
  const first = error.issues[0];
  res.status(400).json({ error: first?.message ?? 'Invalid input payload', issues: error.issues });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const { user, token } = store.registerUser(parsed.data);
      res.status(201).json({ token, user: toPublicUser(user) });
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Registration failed' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    const user = store.findUserByEmail(parsed.data.email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash, user.passwordSalt)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const token = store.createSession(user);
    res.json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/demo-role', (req, res) => {
    const parsed = demoRoleSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    const user = store.getDemoUserByRole(parsed.data.role);
    const token = store.createSession(user);
    res.json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthRequest, res) => {
    if (req.authToken) store.deleteSession(req.authToken);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: toPublicUser(req.user!) });
  });

  // Public preview snapshot for landing page
  app.get('/api/public/demo-preview', (_req, res) => {
    const owner = store.getDemoUserByRole('owner');
    const payload = store.getBootstrap(owner);
    res.json({
      workspace: payload.workspace,
      settings: payload.settings,
      categories: payload.categories,
      products: payload.products,
      investments: payload.investments,
    });
  });

  // Protected Bootstrap
  app.get('/api/bootstrap', requireAuth, (req: AuthRequest, res) => {
    res.json(store.getBootstrap(req.user!));
  });

  // Products CRUD (Owner only)
  app.post('/api/products', requireAuth, (req: AuthRequest, res) => {
    if (!canManageProducts(req.user!.role)) {
      return res.status(403).json({ error: 'Only the Product Owner can launch new products.' });
    }
    const parsed = productCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const product = store.createProduct(req.user!, parsed.data);
      res.status(201).json({ product, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to launch product' });
    }
  });

  app.put('/api/products/:id', requireAuth, (req: AuthRequest, res) => {
    if (!canManageProducts(req.user!.role)) {
      return res.status(403).json({ error: 'Only the Product Owner can edit launched products.' });
    }
    const parsed = productUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const product = store.updateProduct(req.user!, req.params.id, parsed.data);
      res.json({ product, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Product not found' });
    }
  });

  app.delete('/api/products/:id', requireAuth, (req: AuthRequest, res) => {
    if (!canManageProducts(req.user!.role)) {
      return res.status(403).json({ error: 'Only the Product Owner can remove products.' });
    }
    try {
      store.deleteProduct(req.user!, req.params.id);
      res.json({ ok: true, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Product not found' });
    }
  });

  // Investments (Investor submits; Owner approves or declines)
  app.post('/api/investments', requireAuth, (req: AuthRequest, res) => {
    if (!canSubmitInvestment(req.user!.role)) {
      return res.status(403).json({
        error: 'Switch to an Investor account to commit capital to launched products.',
      });
    }
    const parsed = investmentCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const investment = store.submitInvestment(req.user!, parsed.data);
      res.status(201).json({ investment, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Investment failed' });
    }
  });

  app.patch('/api/investments/:id/approve', requireAuth, (req: AuthRequest, res) => {
    if (!canApproveInvestments(req.user!.role)) {
      return res.status(403).json({
        error: 'Explicit Product Owner approval is required to accept investor commitments.',
      });
    }
    try {
      const investment = store.approveInvestment(req.user!, req.params.id);
      res.json({ investment, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Approval failed' });
    }
  });

  app.patch('/api/investments/:id/decline', requireAuth, (req: AuthRequest, res) => {
    if (!canApproveInvestments(req.user!.role)) {
      return res.status(403).json({
        error: 'Only the Product Owner can decline investment offers.',
      });
    }
    const parsed = investmentDeclineSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const investment = store.declineInvestment(req.user!, req.params.id, parsed.data.reason);
      res.json({ investment, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Decline failed' });
    }
  });

  // Settings (Owner only)
  app.patch('/api/settings', requireAuth, (req: AuthRequest, res) => {
    if (!canEditSettings(req.user!.role)) {
      return res.status(403).json({ error: 'Investor accounts cannot modify launchpad settings.' });
    }
    const parsed = settingsUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      store.updateSettings(req.user!, parsed.data);
      res.json({ bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Settings update failed' });
    }
  });

  // Notifications
  app.patch('/api/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
    store.markAllNotificationsRead();
    res.json({ bootstrap: store.getBootstrap(req.user!) });
  });

  // Demo reset (Owner only)
  app.post('/api/demo/reset', requireAuth, (req: AuthRequest, res) => {
    if (!canApproveInvestments(req.user!.role)) {
      return res.status(403).json({ error: 'Only the Product Owner can reset demonstration data.' });
    }
    store.resetDemoData();
    const owner = store.getDemoUserByRole('owner');
    const token = store.createSession(owner);
    res.json({ token, bootstrap: store.getBootstrap(owner) });
  });

  // Vite middleware in dev, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distPath)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shelfmark Product Launch & Investor server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Shelfmark server:', err);
  process.exit(1);
});

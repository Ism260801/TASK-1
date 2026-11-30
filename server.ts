import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { InventoryStore, toPublicUser, verifyPassword, type StoredUser } from './server/store.ts';
import {
  canAdjustStock,
  canApproveDiscount,
  canEditSettings,
  canManageProducts,
  canPublishDiscount,
} from './src/domain/intelligence.ts';

interface AuthRequest extends Request {
  user?: StoredUser;
  authToken?: string;
}

const store = new InventoryStore();

// Validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['owner', 'manager', 'staff']).default('owner'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
});

const demoRoleSchema = z.object({
  role: z.enum(['owner', 'manager', 'staff']),
});

const productCreateSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required'),
  sku: z.string().trim().min(2, 'SKU is required'),
  barcode: z.string().trim().default(''),
  categoryId: z.string().min(1, 'Category is required'),
  supplier: z.string().trim().min(2, 'Supplier is required'),
  unit: z.string().trim().min(1, 'Unit label is required'),
  purchasePrice: z.coerce.number().positive('Purchase price must be greater than 0'),
  sellingPrice: z.coerce.number().positive('Selling price must be greater than 0'),
  imageUrl: z.string().optional(),
  initialBatch: z
    .object({
      batchNumber: z.string().trim().min(2, 'Batch number is required'),
      quantity: z.coerce.number().int().positive('Quantity must be a positive integer'),
      expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
    })
    .optional(),
});

const productUpdateSchema = productCreateSchema.omit({ initialBatch: true }).partial();

const batchCreateSchema = z.object({
  productId: z.string().min(1),
  batchNumber: z.string().trim().min(2, 'Batch number is required'),
  quantity: z.coerce.number().int().positive('Quantity must be greater than 0'),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expiry date must be YYYY-MM-DD'),
  receivedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

const batchAdjustSchema = z.object({
  quantityDelta: z.coerce.number().int().refine((v) => v !== 0, 'Adjustment cannot be zero'),
  type: z.enum(['restock', 'sale', 'discount_sale', 'spoilage', 'adjustment']),
  reason: z.string().trim().min(2, 'Provide a brief reason for the stock movement'),
});

const batchResolveSchema = z.object({
  note: z.string().trim().min(2, 'Resolution note is required'),
});

const discountGenerateSchema = z.object({
  batchId: z.string().min(1),
});

const discountEditSchema = z.object({
  discountPct: z.coerce.number().min(5).max(75),
  offerChannel: z.string().trim().optional(),
});

const discountApproveSchema = z.object({
  offerChannel: z.string().trim().optional(),
});

const discountRejectSchema = z.object({
  reason: z.string().trim().min(2, 'Provide a rejection reason'),
});

const saleCreateSchema = z.object({
  batchId: z.string().min(1),
  quantitySold: z.coerce.number().int().positive('Quantity sold must be at least 1'),
  recommendationId: z.string().optional(),
});

const settingsUpdateSchema = z.object({
  storeName: z.string().trim().min(2).optional(),
  storeLocation: z.string().trim().min(2).optional(),
  thresholds: z
    .object({
      criticalDays: z.coerce.number().int().min(1).max(14),
      highDays: z.coerce.number().int().min(2).max(30),
      moderateDays: z.coerce.number().int().min(3).max(60),
    })
    .refine(
      (t) => t.criticalDays < t.highDays && t.highDays < t.moderateDays,
      'Thresholds must be strictly increasing (Critical < High < Moderate)'
    )
    .optional(),
  discountRules: z
    .object({
      criticalDiscountPct: z.coerce.number().min(5).max(70),
      highDiscountPct: z.coerce.number().min(5).max(60),
      moderateDiscountPct: z.coerce.number().min(5).max(50),
      minMarginFloorPct: z.coerce.number().min(0).max(40),
      highStockBonusQty: z.coerce.number().int().min(5).max(500),
      highStockBonusPct: z.coerce.number().min(0).max(20),
    })
    .optional(),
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
    if (req.authToken) {
      store.deleteSession(req.authToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: toPublicUser(req.user!) });
  });

  // Public preview snapshot for landing page interactive preview (read-only sanitized demo summary)
  app.get('/api/public/demo-preview', (_req, res) => {
    const owner = store.getDemoUserByRole('owner');
    const payload = store.getBootstrap(owner);
    res.json({
      store: payload.store,
      settings: payload.settings,
      categories: payload.categories,
      products: payload.products,
      batches: payload.batches,
      recommendations: payload.recommendations,
      sales: payload.sales,
    });
  });

  // Protected Bootstrap
  app.get('/api/bootstrap', requireAuth, (req: AuthRequest, res) => {
    res.json(store.getBootstrap(req.user!));
  });

  // Products CRUD
  app.post('/api/products', requireAuth, (req: AuthRequest, res) => {
    if (!canManageProducts(req.user!.role)) {
      return res.status(403).json({ error: 'Only Owners and Managers can add products.' });
    }
    const parsed = productCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const created = store.createProduct(req.user!, parsed.data);
      res.status(201).json({ ...created, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create product' });
    }
  });

  app.put('/api/products/:id', requireAuth, (req: AuthRequest, res) => {
    if (!canManageProducts(req.user!.role)) {
      return res.status(403).json({ error: 'Only Owners and Managers can edit products.' });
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
      return res.status(403).json({ error: 'Only Owners and Managers can delete products.' });
    }
    try {
      store.deleteProduct(req.user!, req.params.id);
      res.json({ ok: true, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Product not found' });
    }
  });

  // Inventory Batches
  app.post('/api/batches', requireAuth, (req: AuthRequest, res) => {
    if (!canAdjustStock(req.user!.role)) {
      return res.status(403).json({ error: 'Insufficient permissions to add batches.' });
    }
    const parsed = batchCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const batch = store.createBatch(req.user!, parsed.data);
      res.status(201).json({ batch, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add batch' });
    }
  });

  app.patch('/api/batches/:id/adjust', requireAuth, (req: AuthRequest, res) => {
    if (!canAdjustStock(req.user!.role)) {
      return res.status(403).json({ error: 'Insufficient permissions to adjust stock.' });
    }
    const parsed = batchAdjustSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const batch = store.adjustBatchStock(req.user!, req.params.id, parsed.data);
      res.json({ batch, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to adjust stock' });
    }
  });

  app.patch('/api/batches/:id/resolve', requireAuth, (req: AuthRequest, res) => {
    if (!canAdjustStock(req.user!.role)) {
      return res.status(403).json({ error: 'Insufficient permissions to resolve batch.' });
    }
    const parsed = batchResolveSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const batch = store.resolveBatch(req.user!, req.params.id, parsed.data.note);
      res.json({ batch, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to resolve batch' });
    }
  });

  // Smart Discount Engine & Owner Approval Workflow
  app.post('/api/discounts/generate', requireAuth, (req: AuthRequest, res) => {
    const parsed = discountGenerateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const recommendation = store.generateRecommendationForBatch(req.user!, parsed.data.batchId);
      res.status(201).json({ recommendation, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to generate recommendation' });
    }
  });

  app.patch('/api/discounts/:id/edit', requireAuth, (req: AuthRequest, res) => {
    if (!canEditSettings(req.user!.role)) {
      return res.status(403).json({ error: 'Only Owners and Managers can edit proposed discounts.' });
    }
    const parsed = discountEditSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const recommendation = store.editRecommendation(
        req.user!,
        req.params.id,
        parsed.data.discountPct,
        parsed.data.offerChannel
      );
      res.json({ recommendation, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update discount' });
    }
  });

  app.patch('/api/discounts/:id/approve', requireAuth, (req: AuthRequest, res) => {
    if (!canApproveDiscount(req.user!.role)) {
      return res.status(403).json({
        error: 'Explicit Store Owner approval is required to approve discounts.',
      });
    }
    const parsed = discountApproveSchema.safeParse(req.body ?? {});
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const recommendation = store.approveRecommendation(
        req.user!,
        req.params.id,
        parsed.data.offerChannel
      );
      res.json({ recommendation, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Approval failed' });
    }
  });

  app.patch('/api/discounts/:id/reject', requireAuth, (req: AuthRequest, res) => {
    if (!canApproveDiscount(req.user!.role)) {
      return res.status(403).json({
        error: 'Only the Store Owner can reject discount proposals.',
      });
    }
    const parsed = discountRejectSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const recommendation = store.rejectRecommendation(req.user!, req.params.id, parsed.data.reason);
      res.json({ recommendation, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Rejection failed' });
    }
  });

  app.patch('/api/discounts/:id/publish', requireAuth, (req: AuthRequest, res) => {
    if (!canPublishDiscount(req.user!.role)) {
      return res.status(403).json({
        error: 'Only the Store Owner can publish approved discounts.',
      });
    }
    const parsed = discountApproveSchema.safeParse(req.body ?? {});
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const recommendation = store.publishRecommendation(
        req.user!,
        req.params.id,
        parsed.data.offerChannel
      );
      res.json({ recommendation, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Publishing failed' });
    }
  });

  // Sales recording
  app.post('/api/sales', requireAuth, (req: AuthRequest, res) => {
    const parsed = saleCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      const sale = store.recordSale(req.user!, parsed.data);
      res.status(201).json({ sale, bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to record sale' });
    }
  });

  // Settings
  app.patch('/api/settings', requireAuth, (req: AuthRequest, res) => {
    if (!canEditSettings(req.user!.role)) {
      return res.status(403).json({ error: 'Staff accounts cannot modify store intelligence settings.' });
    }
    const parsed = settingsUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);
    try {
      store.updateSettings(req.user!, parsed.data);
      res.json({ bootstrap: store.getBootstrap(req.user!) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update settings' });
    }
  });

  // Notifications
  app.patch('/api/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
    store.markAllNotificationsRead(req.user!);
    res.json({ bootstrap: store.getBootstrap(req.user!) });
  });

  // Demo reset
  app.post('/api/demo/reset', requireAuth, (req: AuthRequest, res) => {
    if (!canApproveDiscount(req.user!.role)) {
      return res.status(403).json({ error: 'Only the Store Owner can reset demonstration data.' });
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
    console.log(`Shelfmark Inventory Intelligence server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Shelfmark server:', err);
  process.exit(1);
});

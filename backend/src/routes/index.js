import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/security.js';
import { AuthController } from '../controllers/AuthController.js';
import { ProductController } from '../controllers/ProductController.js';
import { CartController } from '../controllers/CartController.js';
import { BuildController } from '../controllers/BuildController.js';
import { OrderController } from '../controllers/OrderController.js';
import { AiController } from '../controllers/AiController.js';

const router = Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const aiLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });

// Auth
router.post('/auth/register', authLimiter, AuthController.register);
router.post('/auth/login', authLimiter, AuthController.login);
router.get('/auth/me', requireAuth, AuthController.me);

// Upload & Products
router.post('/upload', requireAuth, requireAdmin, ProductController.upload);
router.get('/products', ProductController.list);
router.get('/products/:id', ProductController.getOne);
router.post('/products', requireAuth, requireAdmin, ProductController.create);
router.put('/products/:id', requireAuth, requireAdmin, ProductController.replace);
router.patch('/products/:id', requireAuth, requireAdmin, ProductController.updateStock);
router.delete('/products/:id', requireAuth, requireAdmin, ProductController.remove);

// Cart & PC Compatibility
router.get('/cart', requireAuth, CartController.getCart);
router.get('/cart/compatibility', requireAuth, CartController.getCartCompatibility);
router.post('/cart/items', requireAuth, CartController.addItem);
router.patch('/cart/items/:productId', requireAuth, CartController.updateItem);
router.delete('/cart/items/:productId', requireAuth, CartController.removeItem);
router.post('/cart/coupon', requireAuth, CartController.applyCoupon);
router.post('/builds/compatibility', BuildController.checkCompatibility);

// Checkout, Webhook, Customer Orders & Admin Lifecycle
router.post('/checkout', requireAuth, OrderController.checkout);
router.post('/webhooks/maya', OrderController.mayaWebhook);
router.get('/orders', requireAuth, OrderController.list);
router.get('/orders/:id', requireAuth, OrderController.getOne);
router.post('/orders/:id/cancel', requireAuth, OrderController.cancel);

router.get('/admin/dashboard', requireAuth, requireAdmin, OrderController.adminDashboard);
router.get('/admin/orders', requireAuth, requireAdmin, OrderController.adminList);
router.patch('/admin/orders/:id/status', requireAuth, requireAdmin, OrderController.adminUpdateStatus);

// AI Discovery
router.post('/ai/discover', aiLimiter, AiController.discover);

export default router;
import { CartService } from '../services/CartService.js';
import { CompatibilityService } from '../services/CompatibilityService.js';
import { ok, fail } from '../utils/response.js';

const cartService = new CartService();
const compatService = new CompatibilityService();

export class CartController {
  static async getCart(req, res) {
    const cart = await cartService.buildUserCart(req.user.id);
    return ok(res, cart);
  }

  static async getCartCompatibility(req, res) {
    const report = await compatService.checkUserCart(req.user.id);
    return ok(res, report);
  }

  static async addItem(req, res) {
    const { productId, quantity = 1 } = req.body;
    const result = await cartService.addItem(req.user.id, productId, quantity);
    if (result.error === 'NOT_FOUND') return fail(res, 404, 'NOT_FOUND', 'Product not found.');
    if (result.error === 'INSUFFICIENT_STOCK') {
      return fail(res, 409, 'INSUFFICIENT_STOCK', `Only ${result.stock} left in stock.`);
    }
    return ok(res, result.cart);
  }

  static async updateItem(req, res) {
    const result = await cartService.updateQuantity(req.user.id, req.params.productId, req.body.quantity);
    if (result.error === 'INSUFFICIENT_STOCK') {
      return fail(res, 409, 'INSUFFICIENT_STOCK', `Only ${result.stock} left in stock.`);
    }
    return ok(res, result.cart);
  }

  static async removeItem(req, res) {
    const cart = await cartService.removeItem(req.user.id, req.params.productId);
    return ok(res, cart);
  }

  static async applyCoupon(req, res) {
    const result = await cartService.applyCoupon(req.user.id, req.body.code);
    if (result.error === 'INVALID_COUPON') {
      return fail(res, 422, 'INVALID_COUPON', 'Coupon code does not exist.');
    }
    if (result.error === 'COUPON_EXPIRED') {
      return fail(res, 422, 'COUPON_EXPIRED', 'This coupon has expired.');
    }
    return ok(res, result.cart);
  }
}
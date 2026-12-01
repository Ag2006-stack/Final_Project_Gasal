import { OrderService } from '../services/OrderService.js';
import { ok, fail } from '../utils/response.js';

const orderService = new OrderService();

export class OrderController {
  static async checkout(req, res) {
    const result = await orderService.checkout({
      user: req.user,
      shippingAddress: req.body.shippingAddress,
      couponCode: req.body.couponCode,
      idempotencyKey: req.headers['idempotency-key']
    });

    if (result.error === 'EMPTY_CART') return fail(res, 422, 'EMPTY_CART', 'Your cart is empty.');
    if (result.error === 'INSUFFICIENT_STOCK') return fail(res, 409, 'INSUFFICIENT_STOCK', result.message);
    if (result.error === 'ORDER_CREATE_FAILED') return fail(res, 500, 'ORDER_CREATE_FAILED', result.message);
    if (result.error === 'PAYMENT_GATEWAY_ERROR') {
      return fail(res, 502, 'PAYMENT_GATEWAY_ERROR', 'Failed to create Maya checkout session.', result.details);
    }
    return ok(res, result.data);
  }

  static async mayaWebhook(req, res) {
    const outcome = await orderService.handleMayaWebhook(req);
    if (outcome.code) {
      return fail(res, outcome.status, outcome.code, outcome.message);
    }
    return res.status(outcome.status).json(outcome.body);
  }

  static async list(req, res) {
    const orders = await orderService.listUserOrders(req.user.id);
    return ok(res, orders);
  }

  static async getOne(req, res) {
    const order = await orderService.getOrderDetails(req.user.id, req.params.id);
    if (!order) return fail(res, 404, 'NOT_FOUND', 'Order not found.');
    return ok(res, order);
  }

  static async cancel(req, res) {
    const result = await orderService.cancelOrder(req.user.id, req.params.id);
    if (result.error === 'NOT_FOUND') return fail(res, 404, 'NOT_FOUND', 'Order not found.');
    if (result.error === 'ILLEGAL_TRANSITION') return fail(res, 409, 'ILLEGAL_TRANSITION', result.message);
    return ok(res, result.order);
  }

  static async adminList(req, res) {
    const orders = await orderService.adminListOrders(req.query.status || null);
    return ok(res, orders);
  }

  static async adminUpdateStatus(req, res) {
    const { status } = req.body || {};
    if (!status) return fail(res, 422, 'VALIDATION_ERROR', 'Target status is required.');
    const result = await orderService.adminUpdateStatus(req.params.id, status);
    if (result.error === 'NOT_FOUND') return fail(res, 404, 'NOT_FOUND', 'Order not found.');
    if (result.error === 'ILLEGAL_TRANSITION') return fail(res, 409, 'ILLEGAL_TRANSITION', result.message);
    return ok(res, result.order);
  }

  static async adminDashboard(_req, res) {
    const summary = await orderService.getAdminDashboard();
    return ok(res, summary);
  }
}
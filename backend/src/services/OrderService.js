import { supabase } from '../config/supabase.js';
import { Order } from '../models/Order.js';
import { PaymentGatewayFactory } from '../patterns/PaymentGatewayFactory.js';
import { CartService } from './CartService.js';

const ALLOWED_TRANSITIONS = {
  pending_payment: ['paid', 'cancelled', 'payment_failed'],
  paid: ['processing', 'cancelled'],
  processing: ['shipped'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  payment_failed: []
};

export class OrderService {
  constructor() {
    this.cartService = new CartService();
    this.gateway = PaymentGatewayFactory.create('maya');
  }

  async restoreOrderStock(orderId) {
    const { data: items } = await supabase.from('order_items').select('*').eq('order_id', orderId);
    for (const item of items || []) {
      const { data: prod } = await supabase.from('products').select('stock').eq('id', item.product_id).single();
      if (prod) {
        await supabase
          .from('products')
          .update({ stock: Number(prod.stock) + Number(item.quantity) })
          .eq('id', item.product_id);
      }
    }
  }

  async checkout({ user, shippingAddress, couponCode, idempotencyKey }) {
    if (idempotencyKey) {
      const { data: existingOrder } = await supabase
        .from('orders')
        .select('*')
        .eq('idempotency_key', idempotencyKey)
        .single();
      if (existingOrder) {
        return { data: { orderId: existingOrder.id, checkoutUrl: existingOrder.maya_checkout_id } };
      }
    }

    const cart = await this.cartService.buildUserCart(user.id, couponCode);
    if (cart.items.length === 0) return { error: 'EMPTY_CART' };

    // Conditional stock decrement to prevent overselling
    const reserved = [];
    for (const item of cart.items) {
      const { data: prod } = await supabase.from('products').select('stock').eq('id', item.productId).single();
      if (!prod || prod.stock < item.quantity) {
        for (const r of reserved) {
          await supabase.from('products').update({ stock: r.prevStock }).eq('id', r.productId);
        }
        return { error: 'INSUFFICIENT_STOCK', message: `Insufficient stock for ${item.name}.` };
      }
      const { data: updated } = await supabase
        .from('products')
        .update({ stock: prod.stock - item.quantity })
        .eq('id', item.productId)
        .gte('stock', item.quantity)
        .select('id')
        .single();

      if (!updated) {
        for (const r of reserved) {
          await supabase.from('products').update({ stock: r.prevStock }).eq('id', r.productId);
        }
        return { error: 'INSUFFICIENT_STOCK', message: `Stock conflict on ${item.name}.` };
      }
      reserved.push({ productId: item.productId, prevStock: prod.stock });
    }

    const { data: orderRow, error: orderErr } = await supabase
      .from('orders')
      .insert({
        user_id: user.id,
        status: 'pending_payment',
        subtotal: cart.subtotal,
        discount: cart.discount,
        total: cart.total,
        coupon_code: cart.couponCode,
        shipping_address: shippingAddress,
        idempotency_key: idempotencyKey || null
      })
      .select('*')
      .single();

    if (orderErr) {
      for (const r of reserved) {
        await supabase.from('products').update({ stock: r.prevStock }).eq('id', r.productId);
      }
      return { error: 'ORDER_CREATE_FAILED', message: orderErr.message };
    }

    const orderEntity = new Order(orderRow, cart.items);
    await supabase
      .from('order_items')
      .insert(orderEntity.items.map((item) => item.toPersistence(orderEntity.id)));

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const maya = await this.gateway.createCheckout({
      orderId: orderEntity.id,
      total: cart.total,
      buyerName: shippingAddress.fullName,
      buyerPhone: shippingAddress.phone,
      buyerEmail: user.email,
      frontendUrl
    });

    if (!maya.ok) {
      await supabase.from('orders').update({ status: 'payment_failed' }).eq('id', orderEntity.id);
      await this.restoreOrderStock(orderEntity.id);
      return { error: 'PAYMENT_GATEWAY_ERROR', details: maya.data };
    }

    await supabase.from('orders').update({ maya_checkout_id: maya.data.redirectUrl }).eq('id', orderEntity.id);
    await supabase.from('cart_items').delete().eq('user_id', user.id);

    return { data: { orderId: orderEntity.id, checkoutUrl: maya.data.redirectUrl } };
  }

  async handleMayaWebhook(req) {
    if (!this.gateway.verifyWebhookSignature(req)) {
      return { status: 401, code: 'INVALID_WEBHOOK_SIGNATURE', message: 'Invalid webhook signature.' };
    }

    const payload = req.body || {};
    const eventId = String(payload.id || payload.eventId || '');
    const paymentStatus = payload.paymentStatus || payload.status || payload.data?.status;
    const orderId = payload.requestReferenceNumber || payload.data?.requestReferenceNumber;
    const paidAmount = Number(payload.totalAmount?.value ?? payload.data?.totalAmount?.value);
    const paidCurrency = String(
      payload.totalAmount?.currency ?? payload.data?.totalAmount?.currency ?? 'PHP'
    ).toUpperCase();

    if (this.gateway.hasProcessedEvent(eventId)) {
      return { status: 200, body: { received: true, duplicate: true } };
    }
    if (!orderId) {
      return { status: 422, code: 'VALIDATION_ERROR', message: 'Missing requestReferenceNumber.' };
    }

    const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).single();
    if (!order) {
      return { status: 404, code: 'ORDER_NOT_FOUND', message: 'Order not found.' };
    }
    if (order.status === 'paid') {
      this.gateway.markEventProcessed(eventId);
      return { status: 200, body: { received: true, alreadyPaid: true } };
    }

    if (paymentStatus === 'PAYMENT_SUCCESS') {
      const expectedAmount = Number(order.total);
      if (paidCurrency !== 'PHP' || (!Number.isNaN(paidAmount) && Math.abs(paidAmount - expectedAmount) > 0.01)) {
        await supabase.from('orders').update({ status: 'payment_mismatch' }).eq('id', orderId);
        this.gateway.markEventProcessed(eventId);
        return { status: 200, body: { received: true, flagged: 'AMOUNT_OR_CURRENCY_MISMATCH' } };
      }
      await supabase.from('orders').update({ status: 'paid' }).eq('id', orderId);
    } else if (['PAYMENT_FAILED', 'PAYMENT_EXPIRED', 'PAYMENT_CANCELLED'].includes(paymentStatus)) {
      if (order.status === 'pending_payment') {
        await supabase.from('orders').update({ status: 'payment_failed' }).eq('id', orderId);
        await this.restoreOrderStock(orderId);
      }
    }

    this.gateway.markEventProcessed(eventId);
    return { status: 200, body: { received: true } };
  }

  async listUserOrders(userId) {
    const { data } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return data || [];
  }

  async getOrderDetails(userId, orderId) {
    const { data: order } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', orderId)
      .eq('user_id', userId)
      .single();

    if (!order) return null;

    if (order.status === 'pending_payment') {
      try {
        const isPaid = await this.gateway.checkPaymentStatus(order.id);
        if (isPaid) {
          await supabase.from('orders').update({ status: 'paid' }).eq('id', order.id);
          order.status = 'paid';
        }
      } catch {
        // Return current DB status
      }
    }

    return { ...order, items: order.order_items || [] };
  }

  async cancelOrder(userId, orderId) {
    const { data: order } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_id', userId)
      .single();

    if (!order) return { error: 'NOT_FOUND' };
    if (order.status !== 'pending_payment') {
      return { error: 'ILLEGAL_TRANSITION', message: `Cannot cancel order in '${order.status}' status.` };
    }

    const { data: updated } = await supabase
      .from('orders')
      .update({ status: 'cancelled' })
      .eq('id', orderId)
      .select('*')
      .single();

    await this.restoreOrderStock(orderId);
    return { order: updated };
  }

  async adminListOrders(statusFilter = null) {
    let query = supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false });
    if (statusFilter) query = query.eq('status', statusFilter);
    const { data } = await query;
    return data || [];
  }

  async adminUpdateStatus(orderId, nextStatus) {
    const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).single();
    if (!order) return { error: 'NOT_FOUND' };

    const allowed = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowed.includes(nextStatus)) {
      return {
        error: 'ILLEGAL_TRANSITION',
        message: `Illegal transition from '${order.status}' to '${nextStatus}'.`
      };
    }

    const { data: updated } = await supabase
      .from('orders')
      .update({ status: nextStatus })
      .eq('id', orderId)
      .select('*')
      .single();

    if (order.status === 'pending_payment' && ['cancelled', 'payment_failed'].includes(nextStatus)) {
      await this.restoreOrderStock(orderId);
    }

    return { order: updated };
  }

  async getAdminDashboard() {
    const { data: orders } = await supabase.from('orders').select('id, status, total');
    const { data: lowStock } = await supabase
      .from('products')
      .select('id, brand, name, category, stock, price')
      .lte('stock', 5)
      .order('stock', { ascending: true });

    const allOrders = orders || [];
    const paidOrders = allOrders.filter((o) => ['paid', 'processing', 'shipped', 'delivered'].includes(o.status));
    const pendingOrders = allOrders.filter((o) => o.status === 'pending_payment');
    const grossSales = paidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);

    return {
      totalOrders: allOrders.length,
      totalPaidOrders: paidOrders.length,
      pendingOrders: pendingOrders.length,
      grossSales,
      lowStockProducts: lowStock || []
    };
  }
}
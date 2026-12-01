import { BaseEntity } from './BaseEntity.js';

export class OrderItem {
  constructor({ productId, name, price, quantity }) {
    this.productId = productId;
    this.name = name;
    this.price = Number(price);
    this.quantity = Number(quantity);
  }

  getLineTotal() {
    return this.price * this.quantity;
  }

  toPersistence(orderId) {
    return {
      order_id: orderId,
      product_id: this.productId,
      name: this.name,
      price: this.price,
      quantity: this.quantity
    };
  }
}

// Composition: Order owns a collection of OrderItem objects
export class Order extends BaseEntity {
  constructor(raw, items = []) {
    super(raw.id);
    this.userId = raw.user_id;
    this.status = raw.status || 'pending_payment';
    this.subtotal = Number(raw.subtotal || 0);
    this.discount = Number(raw.discount || 0);
    this.total = Number(raw.total || 0);
    this.couponCode = raw.coupon_code || null;
    this.shippingAddress = raw.shipping_address || {};
    this.items = items.map((i) => (i instanceof OrderItem ? i : new OrderItem(i)));
  }

  validate() {
    return Boolean(this.userId && this.items.length > 0 && this.total >= 0);
  }

  toDTO() {
    return {
      id: this.id,
      user_id: this.userId,
      status: this.status,
      subtotal: this.subtotal,
      discount: this.discount,
      total: this.total,
      coupon_code: this.couponCode,
      shipping_address: this.shippingAddress,
      items: this.items
    };
  }
}
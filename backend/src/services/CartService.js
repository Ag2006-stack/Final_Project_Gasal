import { supabase } from '../config/supabase.js';
import {
  DiscountContext,
  NoDiscountStrategy,
  PercentageCouponStrategy
} from '../patterns/DiscountStrategy.js';

export class CartService {
  async buildUserCart(userId, couponCode = null) {
    const { data: rows, error } = await supabase
      .from('cart_items')
      .select('quantity, product_id, products(id, brand, name, price, stock, image_url)')
      .eq('user_id', userId);

    if (error) throw error;

    const items = (rows || [])
      .filter((r) => r.products)
      .map((r) => ({
        productId: r.products.id,
        brand: r.products.brand,
        name: `${r.products.brand} ${r.products.name}`,
        price: Number(r.products.price),
        imageUrl: r.products.image_url,
        quantity: r.quantity
      }));

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const discountContext = new DiscountContext(new NoDiscountStrategy());
    let appliedCode = null;

    if (couponCode) {
      const { data: coupon } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', couponCode.toUpperCase())
        .single();

      if (coupon && coupon.is_active) {
        appliedCode = coupon.code;
        discountContext.setStrategy(new PercentageCouponStrategy(coupon.discount_percent));
      }
    }

    const discount = discountContext.apply(subtotal);
    return {
      items,
      subtotal,
      discount,
      total: Math.max(0, subtotal - discount),
      couponCode: appliedCode
    };
  }

  async addItem(userId, productId, quantity = 1) {
    const { data: product } = await supabase.from('products').select('*').eq('id', productId).single();
    if (!product) return { error: 'NOT_FOUND' };

    const { data: existing } = await supabase
      .from('cart_items')
      .select('*')
      .eq('user_id', userId)
      .eq('product_id', productId)
      .single();

    const nextQty = (existing?.quantity || 0) + Number(quantity);
    if (nextQty > product.stock) {
      return { error: 'INSUFFICIENT_STOCK', stock: product.stock };
    }

    await supabase.from('cart_items').upsert(
      { user_id: userId, product_id: productId, quantity: nextQty },
      { onConflict: 'user_id,product_id' }
    );

    return { cart: await this.buildUserCart(userId) };
  }

  async updateQuantity(userId, productId, quantity) {
    const qty = Number(quantity);
    if (qty <= 0) {
      await supabase.from('cart_items').delete().eq('user_id', userId).eq('product_id', productId);
    } else {
      const { data: product } = await supabase.from('products').select('stock').eq('id', productId).single();
      if (product && qty > product.stock) {
        return { error: 'INSUFFICIENT_STOCK', stock: product.stock };
      }
      await supabase.from('cart_items').update({ quantity: qty }).eq('user_id', userId).eq('product_id', productId);
    }
    return { cart: await this.buildUserCart(userId) };
  }

  async removeItem(userId, productId) {
    await supabase.from('cart_items').delete().eq('user_id', userId).eq('product_id', productId);
    return this.buildUserCart(userId);
  }

  async applyCoupon(userId, rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    const { data: coupon } = await supabase.from('coupons').select('*').eq('code', code).single();
    if (!coupon) return { error: 'INVALID_COUPON' };
    if (!coupon.is_active) return { error: 'COUPON_EXPIRED' };
    return { cart: await this.buildUserCart(userId, code) };
  }
}
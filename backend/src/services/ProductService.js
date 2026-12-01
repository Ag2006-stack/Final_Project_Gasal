import crypto from 'crypto';
import { supabase } from '../config/supabase.js';
import { HardwareProduct } from '../models/Product.js';

export class ProductService {
  async list({ q, category, brand, sort, page = 1, limit = 50 }) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    const safePage = Math.max(1, Number(page) || 1);
    const from = (safePage - 1) * safeLimit;
    const to = from + safeLimit - 1;

    let query = supabase.from('products').select('*', { count: 'exact' }).range(from, to);

    if (q) query = query.or(`name.ilike.%${q}%,brand.ilike.%${q}%`);
    if (category) query = query.eq('category', category);
    if (brand) query = query.ilike('brand', brand);
    if (sort === 'price_asc') query = query.order('price', { ascending: true });
    else if (sort === 'price_desc') query = query.order('price', { ascending: false });
    else query = query.order('created_at', { ascending: false });

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);

    const items = (data || []).map((row) => new HardwareProduct(row).toDTO());
    return { items, meta: { total: count ?? items.length, page: safePage, limit: safeLimit } };
  }

  async getById(id) {
    const { data, error } = await supabase.from('products').select('*').eq('id', id).single();
    if (error || !data) return null;
    return new HardwareProduct(data).toDTO();
  }

  async create(payload) {
    const { data, error } = await supabase
      .from('products')
      .insert({
        brand: payload.brand.trim(),
        name: payload.name.trim(),
        description: payload.description || '',
        category: payload.category,
        price: Number(payload.price),
        stock: Math.max(0, Number(payload.stock ?? 10)),
        image_url: payload.imageUrl || null
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return new HardwareProduct(data).toDTO();
  }

  async replace(id, payload) {
    const { data, error } = await supabase
      .from('products')
      .update({
        brand: payload.brand.trim(),
        name: payload.name.trim(),
        description: payload.description || '',
        category: payload.category,
        price: Number(payload.price),
        stock: Math.max(0, Number(payload.stock ?? 0)),
        image_url: payload.imageUrl || null
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) return null;
    return new HardwareProduct(data).toDTO();
  }

  async updateStock(id, stock) {
    const { data, error } = await supabase
      .from('products')
      .update({ stock: Math.max(0, Number(stock)) })
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) return null;
    return new HardwareProduct(data).toDTO();
  }

  async deleteById(id) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    return !error;
  }

  async uploadImage({ fileName, contentType, base64Data }) {
    const ext = (fileName?.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
    const storagePath = `hardware/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const buffer = Buffer.from(base64Data, 'base64');

    const { error: uploadErr } = await supabase.storage
      .from('product-images')
      .upload(storagePath, buffer, { contentType, upsert: true });

    if (uploadErr) throw new Error(uploadErr.message);

    const { data: publicData } = supabase.storage.from('product-images').getPublicUrl(storagePath);
    return publicData.publicUrl;
  }
}
import { ProductService } from '../services/ProductService.js';
import { ok, fail } from '../utils/response.js';

const productService = new ProductService();

export class ProductController {
  static async list(req, res) {
    try {
      const { items, meta } = await productService.list(req.query);
      return ok(res, items, meta);
    } catch (err) {
      return fail(res, 500, 'DB_ERROR', err.message);
    }
  }

  static async getOne(req, res) {
    const item = await productService.getById(req.params.id);
    if (!item) return fail(res, 404, 'NOT_FOUND', 'Product not found.');
    return ok(res, item);
  }

  static async create(req, res) {
    const { brand, name, category, price } = req.body;
    if (!brand || !name || !category || Number(price) <= 0) {
      return fail(res, 422, 'VALIDATION_ERROR', 'Brand, name, category, and valid price are required.');
    }
    try {
      const created = await productService.create(req.body);
      return ok(res, created, null, 201);
    } catch (err) {
      return fail(res, 500, 'DB_ERROR', err.message);
    }
  }

  static async replace(req, res) {
    const { brand, name, category, price } = req.body;
    if (!brand || !name || !category || Number(price) <= 0) {
      return fail(res, 422, 'VALIDATION_ERROR', 'Brand, name, category, and valid price are required.');
    }
    const updated = await productService.replace(req.params.id, req.body);
    if (!updated) return fail(res, 404, 'NOT_FOUND', 'Product not found.');
    return ok(res, updated);
  }

  static async updateStock(req, res) {
    const updated = await productService.updateStock(req.params.id, req.body.stock);
    if (!updated) return fail(res, 404, 'NOT_FOUND', 'Product not found.');
    return ok(res, updated);
  }

  static async remove(req, res) {
    const deleted = await productService.deleteById(req.params.id);
    if (!deleted) {
      return fail(
        res,
        409,
        'PRODUCT_IN_USE',
        'Cannot delete a product linked to existing orders. Set stock to 0 instead.'
      );
    }
    return ok(res, { deletedId: req.params.id });
  }

  static async upload(req, res) {
    const { fileName, contentType, base64Data } = req.body;
    if (!base64Data || !contentType) {
      return fail(res, 422, 'VALIDATION_ERROR', 'Image file data is required.');
    }
    try {
      const url = await productService.uploadImage({ fileName, contentType, base64Data });
      return ok(res, { url }, null, 201);
    } catch (err) {
      return fail(res, 500, 'UPLOAD_FAILED', err.message);
    }
  }
}
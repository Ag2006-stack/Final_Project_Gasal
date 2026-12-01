import { CompatibilityService } from '../services/CompatibilityService.js';
import { ok, fail } from '../utils/response.js';

const compatService = new CompatibilityService();

export class BuildController {
  static async checkCompatibility(req, res) {
    const { productIds } = req.body || {};
    if (!Array.isArray(productIds)) {
      return fail(res, 422, 'VALIDATION_ERROR', 'productIds array is required.');
    }
    const report = await compatService.checkProductIds(productIds);
    return ok(res, report);
  }
}
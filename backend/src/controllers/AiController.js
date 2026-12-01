import { AiDiscoveryService } from '../services/AiDiscoveryService.js';
import { AiDiscoveryProxy } from '../patterns/AiDiscoveryProxy.js';
import { ok, fail } from '../utils/response.js';

const aiProxy = new AiDiscoveryProxy(new AiDiscoveryService());

export class AiController {
  static async discover(req, res) {
    try {
      const result = await aiProxy.discover(req.body?.prompt);
      return ok(res, result);
    } catch (err) {
      return fail(res, err.status || 500, err.code || 'AI_ERROR', err.message);
    }
  }
}
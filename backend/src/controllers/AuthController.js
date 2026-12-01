import { AuthService } from '../services/AuthService.js';
import { ok, fail } from '../utils/response.js';

const authService = new AuthService();

export class AuthController {
  static async register(req, res) {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 8) {
      return fail(res, 422, 'VALIDATION_ERROR', 'Name, email, and 8+ char password required.');
    }
    const result = await authService.register({ name, email, password });
    if (result.error === 'EMAIL_EXISTS') {
      return fail(res, 409, 'EMAIL_EXISTS', 'Email is already registered.');
    }
    return ok(res, result, null, 201);
  }

  static async login(req, res) {
    const result = await authService.login(req.body);
    if (result.error === 'INVALID_CREDENTIALS') {
      return fail(res, 401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    }
    return ok(res, result);
  }

  static me(req, res) {
    return ok(res, { user: req.user });
  }
}
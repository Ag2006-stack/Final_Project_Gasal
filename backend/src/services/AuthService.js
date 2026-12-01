import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/supabase.js';

export class AuthService {
  async register({ name, email, password }) {
    const password_hash = await bcrypt.hash(password, 10);
    const { data: user, error } = await supabase
      .from('users')
      .insert({ name, email: email.toLowerCase(), password_hash })
      .select('id, name, email, role')
      .single();

    if (error) return { error: 'EMAIL_EXISTS' };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '7d' });
    return { token, user };
  }

  async login({ email, password }) {
    const { data: user } = await supabase
      .from('users')
      .select('*')
      .eq('email', String(email || '').toLowerCase())
      .single();

    if (!user || !(await bcrypt.compare(password || '', user.password_hash))) {
      return { error: 'INVALID_CREDENTIALS' };
    }

    const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    const token = jwt.sign(safeUser, process.env.JWT_SECRET, { expiresIn: '7d' });
    return { token, user: safeUser };
  }
}
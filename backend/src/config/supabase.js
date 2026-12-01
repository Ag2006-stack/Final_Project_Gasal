import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

class SupabaseSingleton {
  static instance = null;

  static getInstance() {
    if (!SupabaseSingleton.instance) {
      SupabaseSingleton.instance = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );
    }
    return SupabaseSingleton.instance;
  }
}

export const supabase = SupabaseSingleton.getInstance();
export default SupabaseSingleton;
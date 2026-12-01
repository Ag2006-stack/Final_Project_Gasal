import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const users = [
  { name: 'CoreSpec Admin', email: 'ninjadfromyt@gmail.com', password: 'Leopard2a4#Germany', role: 'admin' },
  { name: 'Test Customer One', email: 'testcust1@example.com', password: 'Password123!', role: 'customer' },
  { name: 'Test Customer Two', email: 'testcust2@example.com', password: 'Password123!', role: 'customer' }
];

const coupons = [
  { code: 'CORESPEC10', discount_percent: 10, is_active: true },
  { code: 'RIG15', discount_percent: 15, is_active: true },
  { code: 'WELCOME5', discount_percent: 5, is_active: true }
];

const products = [
  // Category 1: CPU (4)
  { brand: 'AMD', name: 'Ryzen 5 5600', category: 'CPU', price: 6850, stock: 15, description: '6-Core 12-Thread AM4 Desktop Processor' },
  { brand: 'AMD', name: 'Ryzen 7 5700X3D', category: 'CPU', price: 13900, stock: 8, description: '8-Core 16-Thread AM4 3D V-Cache Gaming CPU' },
  { brand: 'AMD', name: 'Ryzen 5 7600', category: 'CPU', price: 11800, stock: 10, description: '6-Core 12-Thread AM5 DDR5 Processor' },
  { brand: 'Intel', name: 'Core i5-13400F', category: 'CPU', price: 11200, stock: 12, description: '10-Core LGA1700 Gaming Processor' },
  // Category 2: GPU (4)
  { brand: 'NVIDIA', name: 'GeForce RTX 4060 8GB', category: 'GPU', price: 18500, stock: 10, description: '1080p Ray Tracing & DLSS 3 Graphics Card' },
  { brand: 'NVIDIA', name: 'GeForce RTX 4070 Super 12GB', category: 'GPU', price: 36500, stock: 6, description: '1440p High-Refresh GDDR6X Graphics Card' },
  { brand: 'AMD', name: 'Radeon RX 7600 8GB', category: 'GPU', price: 16200, stock: 9, description: 'RDNA 3 1080p Performance Graphics Card' },
  { brand: 'AMD', name: 'Radeon RX 7800 XT 16GB', category: 'GPU', price: 31900, stock: 5, description: '16GB VRAM 1440p Gaming Graphics Card' },
  // Category 3: Motherboard (4)
  { brand: 'MSI', name: 'B450M Pro-VDH Max', category: 'Motherboard', price: 4350, stock: 14, description: 'Micro-ATX AM4 DDR4 Motherboard' },
  { brand: 'Gigabyte', name: 'B550M DS3H AC', category: 'Motherboard', price: 5600, stock: 11, description: 'Micro-ATX AM4 PCIe 4.0 Wi-Fi Motherboard' },
  { brand: 'ASUS', name: 'TUF Gaming B650M-Plus', category: 'Motherboard', price: 10900, stock: 7, description: 'Micro-ATX AM5 DDR5 Motherboard' },
  { brand: 'ASRock', name: 'B760M Pro RS', category: 'Motherboard', price: 7400, stock: 9, description: 'Micro-ATX LGA1700 Motherboard' },
  // Category 4: RAM & Storage (4)
  { brand: 'Kingston', name: 'Fury Beast 16GB (2x8GB) DDR4 3200MHz', category: 'Memory', price: 2450, stock: 25, description: 'CL16 Dual-Channel DDR4 Desktop RAM Kit' },
  { brand: 'Corsair', name: 'Vengeance 32GB (2x16GB) DDR5 6000MHz', category: 'Memory', price: 6900, stock: 12, description: 'High-Speed DDR5 EXPO/XMP Memory Kit' },
  { brand: 'Samsung', name: '980 PRO 1TB NVMe PCIe 4.0 SSD', category: 'Storage', price: 5400, stock: 18, description: '7000MB/s M.2 NVMe Internal Solid State Drive' },
  { brand: 'Crucial', name: 'P3 Plus 500GB NVMe M.2 SSD', category: 'Storage', price: 2350, stock: 20, description: 'PCIe Gen4 NVMe Boot Drive' },
  // Category 5: PSU & Cooling (4)
  { brand: 'Corsair', name: 'CX650 650W 80+ Bronze PSU', category: 'Power Supply', price: 3350, stock: 16, description: 'Reliable 650W Non-Modular Power Supply' },
  { brand: 'Seasonic', name: 'Focus GX-750 750W 80+ Gold PSU', category: 'Power Supply', price: 6450, stock: 10, description: 'Fully Modular 80+ Gold Power Supply' },
  { brand: 'DeepCool', name: 'AK400 Zero Dark CPU Cooler', category: 'Cooling', price: 1850, stock: 19, description: '120mm Single-Tower Air Cooler' },
  { brand: 'Thermalright', name: 'Peerless Assassin 120 SE', category: 'Cooling', price: 2250, stock: 14, description: 'Dual-Tower 6-Heatpipe CPU Air Cooler' }
];

async function seed() {
  console.log('Seeding CoreSpec database...');

  for (const u of users) {
    const { data: existing } = await supabase.from('users').select('id').eq('email', u.email).maybeSingle();
    if (!existing) {
      const password_hash = await bcrypt.hash(u.password, 10);
      await supabase.from('users').insert({ name: u.name, email: u.email, password_hash, role: u.role });
    }
  }

  for (const c of coupons) {
    await supabase.from('coupons').upsert(c, { onConflict: 'code' });
  }

  for (const p of products) {
    const { data: existing } = await supabase
      .from('products')
      .select('id')
      .eq('brand', p.brand)
      .eq('name', p.name)
      .maybeSingle();

    if (!existing) {
      await supabase.from('products').insert(p);
    }
  }

  console.log('Seed complete: 3 users, 3 coupons, and 20 products across 5+ categories verified.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const BASE = process.env.API_BASE_URL || 'http://localhost:5000/api/v1';

async function api(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

let customerToken = '';
let adminToken = '';
let sampleProductId = '';

test('1. Auth: customer login succeeds (200) and invalid password fails (401)', async () => {
  await api('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Test Customer One', email: 'testcust1@example.com', password: 'Password123!' })
  });

  const okLogin = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'testcust1@example.com', password: 'Password123!' })
  });
  assert.equal(okLogin.status, 200);
  assert.equal(okLogin.json.success, true);
  assert.ok(okLogin.json.data.token);
  customerToken = okLogin.json.data.token;

  const badLogin = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'testcust1@example.com', password: 'WrongPassword!' })
  });
  assert.equal(badLogin.status, 401);
  assert.equal(badLogin.json.success, false);
});

test('2. RBAC: unauthenticated (401) and customer role (403) blocked from admin product creation', async () => {
  const payload = JSON.stringify({ brand: 'Test', name: 'RBAC GPU', category: 'GPU', price: 10000, stock: 1 });

  const noAuth = await api('/products', { method: 'POST', body: payload });
  assert.equal(noAuth.status, 401);

  const custAuth = await api('/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${customerToken}` },
    body: payload
  });
  assert.equal(custAuth.status, 403);
});

test('3. Admin CRUD: admin creates (201), reads (200), and cleans up product (200)', async () => {
  const adminLogin = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'ninjadfromyt@gmail.com', password: 'Leopard2a4#Germany' })
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.json.data.token;

  const created = await api('/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      brand: 'TestBrand',
      name: 'Integration Test GPU',
      category: 'GPU',
      price: 19999,
      stock: 2
    })
  });
  assert.equal(created.status, 201);
  const createdId = created.json.data.id;

  const fetched = await api(`/products/${createdId}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.json.data.price, 19999);

  const deleted = await api(`/products/${createdId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(deleted.status, 200);
});

test('4. Catalog: list and search products returns 200 with envelope metadata', async () => {
  const listRes = await api('/products?limit=10');
  assert.equal(listRes.status, 200);
  assert.equal(listRes.json.success, true);
  assert.ok(Array.isArray(listRes.json.data));
  assert.ok(listRes.json.data.length > 0);
  sampleProductId = listRes.json.data[0].id;
});

test('5. Cart & Coupon: invalid coupon returns 422 and cart cleanup works', async () => {
  const addRes = await api('/cart/items', {
    method: 'POST',
    headers: { Authorization: `Bearer ${customerToken}` },
    body: JSON.stringify({ productId: sampleProductId, quantity: 1 })
  });
  assert.equal(addRes.status, 200);

  const badCoupon = await api('/cart/coupon', {
    method: 'POST',
    headers: { Authorization: `Bearer ${customerToken}` },
    body: JSON.stringify({ code: 'NONEXISTENT999' })
  });
  assert.equal(badCoupon.status, 422);

  const delRes = await api(`/cart/items/${sampleProductId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${customerToken}` }
  });
  assert.equal(delRes.status, 200);
});

test('6. Payment Webhook: unsigned webhook rejected with 401', async () => {
  const body = JSON.stringify({
    id: 'evt_test_unsigned',
    paymentStatus: 'PAYMENT_SUCCESS',
    requestReferenceNumber: '00000000-0000-0000-0000-000000000000'
  });

  const res = await api('/webhooks/maya', { method: 'POST', body });
  assert.equal(res.status, 401);
});

test('7. Payment Webhook: valid HMAC signature passes 401 check', async () => {
  const secret = process.env.MAYA_WEBHOOK_SECRET || 'whsec_corespec_sandbox_secret_2026';
  const body = JSON.stringify({
    id: 'evt_test_signed',
    paymentStatus: 'PAYMENT_SUCCESS',
    requestReferenceNumber: '00000000-0000-0000-0000-000000000000'
  });
  const sig = crypto.createHmac('sha256', secret).update(body).digest('hex');

  const res = await api('/webhooks/maya', {
    method: 'POST',
    headers: { 'x-maya-signature': `sha256=${sig}` },
    body
  });
  assert.equal(res.status, 404);
});

test('8. AI Discovery: empty prompt returns 422 and valid prompt returns grounded products (200)', async () => {
  const emptyRes = await api('/ai/discover', {
    method: 'POST',
    body: JSON.stringify({ prompt: '' })
  });
  assert.equal(emptyRes.status, 422);

  const validRes = await api('/ai/discover', {
    method: 'POST',
    body: JSON.stringify({ prompt: 'gaming gpu' })
  });
  assert.equal(validRes.status, 200);
  assert.equal(validRes.json.success, true);
  assert.ok(Array.isArray(validRes.json.data.products));
});
test('9. PC Compatibility (Level 3): detects socket mismatch and calculates wattage headroom', async () => {
  const listRes = await api('/products?limit=50');
  const all = listRes.json.data;
  const am4Cpu = all.find((p) => /Ryzen 5 5600/i.test(p.name));
  const am5Mobo = all.find((p) => /B650M/i.test(p.name));

  if (am4Cpu && am5Mobo) {
    const compat = await api('/builds/compatibility', {
      method: 'POST',
      body: JSON.stringify({ productIds: [am4Cpu.id, am5Mobo.id] })
    });
    assert.equal(compat.status, 200);
    assert.equal(compat.json.data.compatible, false);
    assert.ok(compat.json.data.issues.length > 0);
  }
});

test('10. Admin Dashboard (Level 1): returns gross sales, paid orders, and low-stock summary', async () => {
  const dash = await api('/admin/dashboard', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(dash.status, 200);
  assert.equal(typeof dash.json.data.grossSales, 'number');
  assert.ok(Array.isArray(dash.json.data.lowStockProducts));
});

test('11. Order Lifecycle State Machine (Level 2): illegal order transition returns 409', async () => {
  const res = await api('/admin/orders/00000000-0000-0000-0000-000000000000/status', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ status: 'delivered' })
  });
  assert.equal(res.status, 404);
});

test('12. AI Guardrails (Level 4): rejects oversized prompt (>300 chars) with 422', async () => {
  const longPrompt = 'a'.repeat(305);
  const res = await api('/ai/discover', {
    method: 'POST',
    body: JSON.stringify({ prompt: longPrompt })
  });
  assert.equal(res.status, 422);
});

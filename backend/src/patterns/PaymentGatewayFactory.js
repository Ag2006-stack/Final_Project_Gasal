import crypto from 'crypto';

export class BasePaymentProvider {
  constructor(name) {
    if (new.target === BasePaymentProvider) {
      throw new Error('BasePaymentProvider is abstract and cannot be instantiated directly.');
    }
    this.name = name;
  }

  async createCheckout(_params) {
    throw new Error('Subclasses must implement createCheckout().');
  }

  verifyWebhookSignature(_req) {
    throw new Error('Subclasses must implement verifyWebhookSignature().');
  }
}

export class MayaPaymentProvider extends BasePaymentProvider {
  constructor() {
    super('maya');
    this.baseUrl = 'https://pg-sandbox.paymaya.com';
    this.processedEvents = new Set();
  }

  async createCheckout({ orderId, total, buyerName, buyerPhone, buyerEmail, frontendUrl }) {
    const authHeader = Buffer.from(`${process.env.MAYA_PUBLIC_KEY}:`).toString('base64');
    const res = await fetch(`${this.baseUrl}/checkout/v1/checkouts`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        totalAmount: { value: total, currency: 'PHP' },
        buyer: {
          firstName: buyerName,
          contact: { phone: buyerPhone, email: buyerEmail }
        },
        redirectUrl: {
          success: `${frontendUrl}/payment/success?orderId=${orderId}`,
          failure: `${frontendUrl}/payment/cancelled?orderId=${orderId}`,
          cancel: `${frontendUrl}/payment/cancelled?orderId=${orderId}`
        },
        requestReferenceNumber: orderId
      })
    });
    const data = await res.json();
    return { ok: res.ok && Boolean(data.redirectUrl), data };
  }

  verifyWebhookSignature(req) {
    const secret = process.env.MAYA_WEBHOOK_SECRET;
    if (!secret) return false;
    const header = req.headers['x-maya-signature'] || req.headers['x-webhook-signature'] || '';
    const providedSig = String(header).replace(/^sha256=/i, '').trim();
    if (!providedSig || !req.rawBody) return false;

    const expectedSig = crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  hasProcessedEvent(eventId) {
    return Boolean(eventId && this.processedEvents.has(eventId));
  }

  markEventProcessed(eventId) {
    if (eventId) this.processedEvents.add(eventId);
  }

  async checkPaymentStatus(orderId) {
    if (!process.env.MAYA_SECRET_KEY) return false;
    const secretAuth = Buffer.from(`${process.env.MAYA_SECRET_KEY}:`).toString('base64');
    const res = await fetch(`${this.baseUrl}/payments/v1/payment-rrns/${orderId}`, {
      headers: { Authorization: `Basic ${secretAuth}` }
    });
    if (!res.ok) return false;
    const payments = await res.json();
    return Array.isArray(payments) && payments.some((p) => p.status === 'PAYMENT_SUCCESS');
  }
}

export class PayMongoPaymentProvider extends BasePaymentProvider {
  constructor() {
    super('paymongo');
  }

  async createCheckout({ orderId, frontendUrl }) {
    return { ok: true, data: { redirectUrl: `${frontendUrl}/payment/success?orderId=${orderId}` } };
  }

  verifyWebhookSignature(req) {
    return Boolean(req.headers['paymongo-signature']);
  }
}

export class PaymentGatewayFactory {
  static create(provider = 'maya') {
    const key = String(provider).toLowerCase();
    if (key === 'maya') return new MayaPaymentProvider();
    if (key === 'paymongo') return new PayMongoPaymentProvider();
    throw new Error(`Unsupported payment provider: ${provider}`);
  }
}
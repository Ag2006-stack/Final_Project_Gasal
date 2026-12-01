import crypto from 'crypto';

export const ok = (res, data, meta = null, status = 200) =>
  res.status(status).json({ success: true, data, meta });

export const fail = (res, status, code, message, details = null) =>
  res.status(status).json({
    success: false,
    error: { code, message, details },
    requestId: crypto.randomUUID()
  });
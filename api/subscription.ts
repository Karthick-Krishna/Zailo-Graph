import { handleSubscriptionRequest } from '../server/firebaseBackendHandler';

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    const action = req.query?.action || req.body?.action || '';
    const result = await handleSubscriptionRequest({
      method: req.method || 'POST',
      action: String(action),
      authHeader: req.headers?.authorization || req.headers?.Authorization,
      body: typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {},
    });
    res.status(result.status).json(result.body);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Subscription backend error.' });
  }
}

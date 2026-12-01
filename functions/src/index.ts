import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { handleSubscriptionRequest, sweepExpiredSubscriptions } from '../../server/firebaseBackendHandler';

export const subscriptionApi = onRequest({ cors: true }, async (req, res) => {
  const action = String(req.query?.action || req.body?.action || '');
  const result = await handleSubscriptionRequest({
    method: req.method,
    action,
    authHeader: req.headers.authorization,
    body: typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {},
  });
  res.status(result.status).json(result.body);
});

export const expireSubscriptionsHourly = onSchedule('every 60 minutes', async () => {
  await sweepExpiredSubscriptions();
});

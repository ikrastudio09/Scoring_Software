// Tournament awards & champions.
//   Admin  (mounted under /api/admin, admin role):  GET  /awards, GET /awards/candidates,
//          PUT /awards (save draft), POST /awards/publish, POST /awards/unpublish
//   Public (mounted under /api):                    GET  /awards  (published snapshot only)
// Every route is scoped by ?category=mens|ladies|kids (or id).
import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/http.js';
import * as v from '../validation.js';
import { resolveCategory } from '../services/categories.js';
import {
  getAdminAwards, getAwardCandidates, getPublicAwards, publishAwards, saveAwardsDraft, unpublishAwards,
} from '../services/awards.js';

const categoryFrom = (req) => resolveCategory(typeof req.query.category === 'string' ? req.query.category : undefined);

export const awardsAdminRouter = Router();
awardsAdminRouter.get('/awards', requireAdmin, validate(v.categoryQuery, 'query'), async (req, res) => {
  res.json(await getAdminAwards(await categoryFrom(req)));
});
awardsAdminRouter.get('/awards/candidates', requireAdmin, validate(v.categoryQuery, 'query'), async (req, res) => {
  res.json(await getAwardCandidates(await categoryFrom(req)));
});
awardsAdminRouter.put('/awards', requireAdmin, validate(v.categoryQuery, 'query'), validate(v.awardsDraftSchema), async (req, res) => {
  res.json(await saveAwardsDraft(await categoryFrom(req), req.body.selections, req.user));
});
awardsAdminRouter.post('/awards/publish', requireAdmin, validate(v.categoryQuery, 'query'), async (req, res) => {
  res.json(await publishAwards(await categoryFrom(req), req.user));
});
awardsAdminRouter.post('/awards/unpublish', requireAdmin, validate(v.categoryQuery, 'query'), async (req, res) => {
  res.json(await unpublishAwards(await categoryFrom(req), req.user));
});

export const awardsPublicRouter = Router();
awardsPublicRouter.get('/awards', validate(v.categoryQuery, 'query'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await getPublicAwards(await categoryFrom(req)));
});

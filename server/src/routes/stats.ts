import express from 'express';
import { getStats } from '../controllers/stats';
import { authenticateToken } from '../middleware/auth';
import { checkCache } from '../middleware/cacheMiddleware';

const router = express.Router();

router.get('/', authenticateToken, checkCache, getStats);

export default router;

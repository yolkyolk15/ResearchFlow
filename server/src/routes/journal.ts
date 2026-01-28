import { Router } from 'express';
import { lookupJournal } from '../controllers/journal';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/lookup', authenticateToken, lookupJournal);

export default router;

import { Router } from 'express';
import { globalSearch } from '../controllers/search';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/', authenticateToken, globalSearch);

export default router;

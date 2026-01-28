import { Router } from 'express';
import { getNotifications } from '../controllers/notification';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/', authenticateToken, getNotifications);

export default router;

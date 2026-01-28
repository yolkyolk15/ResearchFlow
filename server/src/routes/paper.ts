import { Router } from 'express';
import { getPapers, createPaper, updatePaper, deletePaper, addHistory, deleteHistory, updateHistory, batchDeletePapers } from '../controllers/paper';
import { authenticateToken } from '../middleware/auth';
import { checkCache } from '../middleware/cacheMiddleware';

const router = Router();

router.use(authenticateToken);

router.get('/', checkCache, getPapers);
router.post('/batch-delete', batchDeletePapers);
router.post('/', createPaper);
router.put('/:id', updatePaper);
router.delete('/:id', deletePaper);
router.post('/:id/history', addHistory);
router.put('/:id/history/:historyId', updateHistory);
router.delete('/:id/history/:historyId', deleteHistory);

export default router;

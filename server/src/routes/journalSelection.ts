import { Router } from 'express';
import { 
  getJournalSelections, 
  createJournalSelection, 
  deleteJournalSelection, 
  updateJournalSelection 
} from '../controllers/journalSelection';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/', authenticateToken, getJournalSelections);
router.post('/', authenticateToken, createJournalSelection);
router.put('/:id', authenticateToken, updateJournalSelection);
router.delete('/:id', authenticateToken, deleteJournalSelection);

export default router;

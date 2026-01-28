import { Router } from 'express';
import { getProjects, createProject, deleteProject, updateProject, batchDeleteProjects } from '../controllers/project';
import { authenticateToken } from '../middleware/auth';
import { checkCache } from '../middleware/cacheMiddleware';

const router = Router();

router.use(authenticateToken);

router.get('/', checkCache, getProjects);
router.post('/batch-delete', batchDeleteProjects);
router.post('/', createProject);
router.put('/:id', updateProject);
router.delete('/:id', deleteProject);

export default router;

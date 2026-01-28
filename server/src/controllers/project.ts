import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middleware/auth';
import { cache } from '../utils/cache';

const projectSchema = z.object({
  name: z.string().min(1),
  code: z.string().optional().nullable(),
  category: z.enum(['HORIZONTAL', 'VERTICAL']),
  role: z.enum(['LEADER', 'PARTICIPANT']),
  totalFund: z.number().optional().nullable(),
  usedFund: z.number().optional().nullable().default(0),
  source: z.string().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  status: z.enum(['ACTIVE', 'COMPLETED']),
});

export const getProjects = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { status } = req.query;
    
    // Pagination
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (status && status !== 'ALL') {
      where.status = status;
    }

    const [projects, total, counts] = await Promise.all([
      prisma.project.findMany({
        where,
        orderBy: [
          { status: 'asc' },
          { endDate: 'desc' },
          { createdAt: 'desc' }
        ],
        skip,
        take: limit,
      }),
      prisma.project.count({ where }),
      prisma.project.groupBy({
        by: ['status'],
        where: { userId },
        _count: true
      })
    ]);

    const totalCount = await prisma.project.count({ where: { userId } });
    const stats = {
      ALL: totalCount,
      ACTIVE: counts.find(c => c.status === 'ACTIVE')?._count || 0,
      COMPLETED: counts.find(c => c.status === 'COMPLETED')?._count || 0,
    };

    res.json({
      data: projects,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },
      stats
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching projects' });
  }
};

export const createProject = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const data = projectSchema.parse(req.body);

    const project = await prisma.project.create({
      data: {
        ...data,
        userId,
      },
    });
    
    cache.clearPattern(`^${userId}:/api/projects.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.status(201).json(project);
  } catch (error) {
     if (error instanceof z.ZodError) {
      return res.status(400).json({ message: error.errors });
    }
    res.status(500).json({ message: 'Error creating project' });
  }
};

export const deleteProject = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const project = await prisma.project.findFirst({ where: { id: Number(id), userId } });
    if (!project) return res.status(404).json({ message: 'Project not found' });

    await prisma.project.delete({ where: { id: Number(id) } });

    cache.clearPattern(`^${userId}:/api/projects.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.json({ message: 'Project deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting project' });
  }
};

export const updateProject = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user!.id;
        const { id } = req.params;
        const data = projectSchema.partial().parse(req.body);

        const project = await prisma.project.findFirst({ where: { id: Number(id), userId } });
        if (!project) return res.status(404).json({ message: 'Project not found' });

        const updated = await prisma.project.update({
            where: { id: Number(id) },
            data
        });

        cache.clearPattern(`^${userId}:/api/projects.*`);
        cache.clearPattern(`^${userId}:/api/stats.*`);

        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: 'Error updating project' });
    }
};

export const batchDeleteProjects = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Invalid or empty ids array' });
    }

    const count = await prisma.project.count({
        where: {
            id: { in: ids.map(Number) },
            userId
        }
    });

    if (count !== ids.length) {
         return res.status(403).json({ message: 'One or more projects do not belong to user' });
    }

    await prisma.project.deleteMany({
      where: {
        id: { in: ids.map(Number) },
        userId
      }
    });

    cache.clearPattern(`^${userId}:/api/projects.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.json({ message: 'Projects deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting projects' });
  }
};

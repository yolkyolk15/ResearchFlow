import { Response } from 'express';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middleware/auth';

export const globalSearch = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { q } = req.query;

    if (!q || typeof q !== 'string') {
      return res.json({ papers: [], projects: [] });
    }

    const [papers, projects] = await Promise.all([
      prisma.paper.findMany({
        where: {
          userId,
          title: {
            contains: q,
          },
        },
        take: 5,
        select: {
          id: true,
          title: true,
          status: true,
        }
      }),
      prisma.project.findMany({
        where: {
          userId,
          name: {
            contains: q,
          },
        },
        take: 5,
        select: {
          id: true,
          name: true,
          status: true,
        }
      }),
    ]);

    res.json({ papers, projects });
  } catch (error) {
    res.status(500).json({ message: 'Error performing search' });
  }
};

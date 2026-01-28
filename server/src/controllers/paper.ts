import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middleware/auth';
import { cache } from '../utils/cache';

const paperSchema = z.object({
  title: z.string().min(1),
  authors: z.string().optional().default(''),
  journal: z.string().optional(),
  status: z.enum(['PUBLISHED', 'UNDER_REVIEW', 'IN_PREPARATION']),
  year: z.number().optional(),
  month: z.number().optional(),
  if: z.number().optional(),
  quartile: z.enum(['Q1', 'Q2', 'Q3', 'Q4']).optional(),
  casQuartile: z.enum(['1区', '2区', '3区', '4区']).optional(),
  authorRole: z.enum(['FIRST', 'CO_FIRST', 'CORRESPONDING', 'ORDINARY', 'FIRST_CORRESPONDING', 'CO_FIRST_CORRESPONDING']).optional(),
  publicationType: z.enum(['JOURNAL', 'CONFERENCE']).optional(),
  column: z.string().optional(),
  chineseCore: z.string().optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).nullable().optional(),
});

export const getPapers = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { status, year, quartile, casQuartile, authorRole, publicationType, sortBy, sortOrder } = req.query;
    
    // Pagination
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50; // Default to 50 to avoid breaking too much UI initially
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (status) {
      where.status = status;
    }
    if (year) {
      where.year = Number(year);
    }
    if (quartile) {
      where.quartile = quartile;
    }
    if (casQuartile) {
      where.casQuartile = casQuartile;
    }
    if (authorRole) {
      where.authorRole = authorRole;
    }
    if (publicationType) {
      where.publicationType = publicationType;
    }

    let orderBy: any = {};
    if (sortBy && sortOrder) {
        orderBy[String(sortBy)] = String(sortOrder);
    } else if (status === 'PUBLISHED') {
      orderBy = [
        { publicationType: 'asc' }, // JOURNAL < CONFERENCE
        { authorRole: 'asc' },      // FIRST < CO_FIRST < ...
        { if: 'desc' },             // High IF first
        { quartile: 'asc' },        // Q1 < Q2 < ...
        { year: 'desc' }            // Newest first
      ];
    } else {
      orderBy.updatedAt = 'desc';
    }

    const [papers, total] = await Promise.all([
      prisma.paper.findMany({
        where,
        include: {
          history: {
            orderBy: { date: 'desc' }
          },
        },
        orderBy,
        // Remove skip/take for default sorting to allow memory sort if needed
        // but for now let's try to stick to Prisma if possible or apply sort to the result
      }),
      prisma.paper.count({ where })
    ]);

    const sortedPapers = papers;

    // Apply custom complex sorting if it's the default view for PUBLISHED papers
    if (!sortBy && status === 'PUBLISHED') {
      const pubTypeOrder = { 'JOURNAL': 0, 'CONFERENCE': 1 };
      const roleOrder = { 
        'FIRST': 0, 
        'FIRST_CORRESPONDING': 1,
        'CO_FIRST': 2, 
        'CO_FIRST_CORRESPONDING': 3,
        'CORRESPONDING': 4, 
        'ORDINARY': 5 
      };
      const quartileOrder = { 'Q1': 0, 'Q2': 1, 'Q3': 2, 'Q4': 3, '1区': 0, '2区': 1, '3区': 2, '4区': 3 };

      sortedPapers.sort((a: any, b: any) => {
        // 1. Publication Type
        const typeA = pubTypeOrder[a.publicationType as keyof typeof pubTypeOrder] ?? 99;
        const typeB = pubTypeOrder[b.publicationType as keyof typeof pubTypeOrder] ?? 99;
        if (typeA !== typeB) return typeA - typeB;

        // 2. Author Role
        const roleA = roleOrder[a.authorRole as keyof typeof roleOrder] ?? 99;
        const roleB = roleOrder[b.authorRole as keyof typeof roleOrder] ?? 99;
        if (roleA !== roleB) return roleA - roleB;

        // 3. Impact Factor (desc)
        const ifA = a.if ?? 0;
        const ifB = b.if ?? 0;
        if (ifA !== ifB) return ifB - ifA;

        // 4. Quartile
        const qA = quartileOrder[a.quartile as keyof typeof quartileOrder] ?? 
                 quartileOrder[a.casQuartile as keyof typeof quartileOrder] ?? 99;
        const qB = quartileOrder[b.quartile as keyof typeof quartileOrder] ?? 
                 quartileOrder[b.casQuartile as keyof typeof quartileOrder] ?? 99;
        if (qA !== qB) return qA - qB;

        // 5. Year (desc)
        return (b.year || 0) - (a.year || 0);
      });
    }

    // Apply manual pagination after potential in-memory sort
    const paginatedPapers = sortedPapers.slice(skip, skip + limit);

    res.json({
      data: paginatedPapers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching papers' });
  }
};

export const createPaper = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const data = paperSchema.parse(req.body);

    const paper = await prisma.paper.create({
      data: {
        ...data,
        userId,
      },
    });

    cache.clearPattern(`^${userId}:/api/papers.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.status(201).json(paper);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: error.errors });
    }
    res.status(500).json({ message: 'Error creating paper' });
  }
};

export const updatePaper = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const data = paperSchema.partial().parse(req.body);

    const paper = await prisma.paper.findFirst({
        where: { id: Number(id), userId }
    });

    if (!paper) {
        return res.status(404).json({ message: 'Paper not found' });
    }

    const updatedPaper = await prisma.paper.update({
      where: { id: Number(id) },
      data,
    });

    cache.clearPattern(`^${userId}:/api/papers.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.json(updatedPaper);
  } catch (error) {
    res.status(500).json({ message: 'Error updating paper' });
  }
};

export const deletePaper = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const paper = await prisma.paper.findFirst({
        where: { id: Number(id), userId }
    });

    if (!paper) {
        return res.status(404).json({ message: 'Paper not found' });
    }

    await prisma.paper.delete({ where: { id: Number(id) } });

    cache.clearPattern(`^${userId}:/api/papers.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.json({ message: 'Paper deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting paper' });
  }
};

export const addHistory = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const { journal, status, date, reason } = req.body;

    const paper = await prisma.paper.findFirst({
        where: { id: Number(id), userId }
    });

    if (!paper) {
        return res.status(404).json({ message: 'Paper not found' });
    }

    const history = await prisma.submissionRecord.create({
        data: {
            paperId: Number(id),
            journal,
            status,
            date: new Date(date),
            reason
        }
    });

    cache.clearPattern(`^${userId}:/api/papers.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.status(201).json(history);
  } catch (error) {
    res.status(500).json({ message: 'Error adding history' });
  }
};

export const updateHistory = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id, historyId } = req.params;
    const { journal, status, date, reason } = req.body;

    const paper = await prisma.paper.findFirst({
        where: { id: Number(id), userId }
    });

    if (!paper) {
        return res.status(404).json({ message: 'Paper not found' });
    }

    const history = await prisma.submissionRecord.findFirst({
        where: { id: Number(historyId), paperId: Number(id) }
    });

    if (!history) {
        return res.status(404).json({ message: 'History record not found' });
    }

    const updatedHistory = await prisma.submissionRecord.update({
        where: { id: Number(historyId) },
        data: {
            journal,
            status,
            date: date ? new Date(date) : undefined,
            reason
        }
    });

    cache.clearPattern(`^${userId}:/api/papers.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.json(updatedHistory);
  } catch (error) {
    res.status(500).json({ message: 'Error updating history' });
  }
};

export const deleteHistory = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id, historyId } = req.params;

    const paper = await prisma.paper.findFirst({
        where: { id: Number(id), userId }
    });

    if (!paper) {
        return res.status(404).json({ message: 'Paper not found' });
    }

    // Verify history belongs to paper
    const history = await prisma.submissionRecord.findFirst({
        where: { id: Number(historyId), paperId: Number(id) }
    });

    if (!history) {
        return res.status(404).json({ message: 'History record not found' });
    }

    await prisma.submissionRecord.delete({
        where: { id: Number(historyId) }
    });

    cache.clearPattern(`^${userId}:/api/papers.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.json({ message: 'History record deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting history' });
  }
};

export const batchDeletePapers = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Invalid or empty ids array' });
    }

    const count = await prisma.paper.count({
        where: {
            id: { in: ids.map(Number) },
            userId
        }
    });

    if (count !== ids.length) {
         return res.status(403).json({ message: 'One or more papers do not belong to user' });
    }

    await prisma.paper.deleteMany({
      where: {
        id: { in: ids.map(Number) },
        userId
      }
    });

    cache.clearPattern(`^${userId}:/api/papers.*`);
    cache.clearPattern(`^${userId}:/api/stats.*`);

    res.json({ message: 'Papers deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting papers' });
  }
};

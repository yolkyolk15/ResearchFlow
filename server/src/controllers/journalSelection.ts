import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middleware/auth';

const journalSelectionSchema = z.object({
  paperTitle: z.string().min(1),
  journalName: z.string().min(1),
  jcrQuartile: z.string().optional().nullable(),
  casQuartile: z.string().optional().nullable(),
  impactFactor: z.number().optional().nullable(),
  isOA: z.enum(['YES', 'NO', 'OPTIONAL']),
});

export const getJournalSelections = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const selections = await prisma.journalSelection.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(selections);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching journal selections' });
  }
};

export const createJournalSelection = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const data = journalSelectionSchema.parse(req.body);
    const selection = await prisma.journalSelection.create({
      data: {
        ...data,
        userId,
      },
    });
    res.status(201).json(selection);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: error.errors });
    }
    res.status(500).json({ message: 'Error creating journal selection' });
  }
};

export const deleteJournalSelection = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    await prisma.journalSelection.deleteMany({
      where: { id: Number(id), userId },
    });
    res.json({ message: 'Selection deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting journal selection' });
  }
};

export const updateJournalSelection = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const data = journalSelectionSchema.parse(req.body);
    const selection = await prisma.journalSelection.updateMany({
      where: { id: Number(id), userId },
      data,
    });
    res.json(selection);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: error.errors });
    }
    res.status(500).json({ message: 'Error updating journal selection' });
  }
};

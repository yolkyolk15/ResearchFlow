import { Request, Response } from 'express';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middleware/auth';

export const getStats = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    // 1. Overview Stats
    const publishedPapers = await prisma.paper.findMany({
      where: { userId, status: 'PUBLISHED' },
      select: { if: true, year: true }
    });

    const totalPapers = publishedPapers.length;
    const totalIF = publishedPapers.reduce((sum: number, p: { if: number | null }) => sum + (p.if || 0), 0);

    const projects = await prisma.project.findMany({
      where: { userId },
      select: { totalFund: true, usedFund: true, category: true, status: true }
    });

    const totalProjects = projects.length;
    const activeProjects = projects.filter((p: { status: string }) => p.status === 'ACTIVE').length;
    const totalFundBalance = projects.reduce((sum: number, p: any) => sum + ((p.totalFund || 0) - (p.usedFund || 0)), 0);
    const totalFund = projects.reduce((sum: number, p: any) => sum + (p.totalFund || 0), 0);

    // 2. Trends (Last 5 years)
    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 5 }, (_, i) => currentYear - 4 + i);
    
    const trends = years.map(year => {
      const papersInYear = publishedPapers.filter((p: { year: number | null }) => p.year === year);
      return {
        year: year.toString(),
        papers: papersInYear.length,
        if: parseFloat(papersInYear.reduce((sum: number, p: { if: number | null }) => sum + (p.if || 0), 0).toFixed(2))
      };
    });

    // 3. Funds Composition
    const horizontalFund = projects
      .filter((p: { category: string }) => p.category === 'HORIZONTAL')
      .reduce((sum: number, p: any) => sum + (p.totalFund || 0), 0);
    
    const verticalFund = projects
      .filter((p: { category: string }) => p.category === 'VERTICAL')
      .reduce((sum: number, p: any) => sum + (p.totalFund || 0), 0);

    const funds = [
      { name: '横向项目', value: horizontalFund, color: '#2563EB' },
      { name: '纵向项目', value: verticalFund, color: '#60A5FA' }
    ];

    // 4. Funnel (Paper Status)
    const allPapers = await prisma.paper.findMany({
      where: { userId },
      select: { status: true }
    });

    const prepCount = allPapers.filter((p: { status: string }) => p.status === 'IN_PREPARATION').length;
    const reviewCount = allPapers.filter((p: { status: string }) => p.status === 'UNDER_REVIEW').length;
    const publishedCount = allPapers.filter((p: { status: string }) => p.status === 'PUBLISHED').length;

    const funnel = [
      { value: prepCount, name: '准备中', fill: '#60A5FA' },
      { value: reviewCount, name: '审稿中', fill: '#2563EB' },
      { value: publishedCount, name: '已发表', fill: '#1E40AF' }
    ];

    res.json({
      overview: {
        totalIF: parseFloat(totalIF.toFixed(2)),
        totalPapers,
        totalProjects,
        activeProjects,
        totalFundBalance,
        totalFund
      },
      trends,
      funds,
      funnel
    });

  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

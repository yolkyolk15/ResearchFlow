import { Response } from 'express';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middleware/auth';

export const getNotifications = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const now = new Date();
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const notifications: any[] = [];

    // 1. 项目结题提醒 (30天内到期)
    const expiringProjects = await prisma.project.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        endDate: {
          not: null,
        },
      },
    });

    expiringProjects.forEach(project => {
      if (project.endDate) {
        const endDate = new Date(project.endDate);
        if (endDate >= now && endDate <= thirtyDaysLater) {
          const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          notifications.push({
            id: `project-expire-${project.id}`,
            type: 'PROJECT_DEADLINE',
            title: '项目即将到期',
            message: `项目《${project.name}》将于 ${daysLeft} 天后（${project.endDate}）结题，请及时处理。`,
            priority: daysLeft <= 7 ? 'HIGH' : 'MEDIUM',
            date: project.endDate,
            link: '/projects',
          });
        } else if (endDate < now) {
            notifications.push({
                id: `project-overdue-${project.id}`,
                type: 'PROJECT_OVERDUE',
                title: '项目已逾期',
                message: `项目《${project.name}》已于 ${project.endDate} 到期，请尽快办理结题手续。`,
                priority: 'HIGH',
                date: project.endDate,
                link: '/projects',
              });
        }
      }
    });

    // 2. 论文审稿超时提醒 (超过60天未更新)
    const reviewPapers = await prisma.paper.findMany({
      where: {
        userId,
        status: 'UNDER_REVIEW',
      },
      include: {
        history: {
          orderBy: { date: 'desc' },
          take: 1,
        },
      },
    });

    reviewPapers.forEach(paper => {
      const lastUpdate = paper.history[0]?.date || paper.updatedAt;
      if (lastUpdate < sixtyDaysAgo) {
        const daysInReview = Math.ceil((now.getTime() - new Date(lastUpdate).getTime()) / (1000 * 60 * 60 * 24));
        notifications.push({
          id: `paper-review-timeout-${paper.id}`,
          type: 'PAPER_REVIEW_TIMEOUT',
          title: '审稿周期提醒',
          message: `论文《${paper.title}》已处于“${paper.history[0]?.status || '投稿'}”状态超过 ${daysInReview} 天，建议关注进度。`,
          priority: 'MEDIUM',
          date: lastUpdate.toISOString().split('T')[0],
          link: '/under-review',
        });
      }
    });

    // 按优先级和日期排序
    notifications.sort((a, b) => {
        if (a.priority === 'HIGH' && b.priority !== 'HIGH') return -1;
        if (a.priority !== 'HIGH' && b.priority === 'HIGH') return 1;
        return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    res.json(notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Error fetching notifications' });
  }
};

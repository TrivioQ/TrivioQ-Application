import { Router, Request, Response } from 'express';
import { prisma } from '@trivioq/database';
import { cached } from '../utils/cache';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    // Public landing-page counters: a full-table count + aggregate on every hit is wasteful.
    const stats = await cached('stats', 60, async () => {
      const activeLearners = await prisma.user.count();
      const aggregations = await prisma.user.aggregate({ _sum: { questionsAnswered: true } });
      const activeCategories = await prisma.category.count();
      return { activeLearners, questionsAnswered: aggregations._sum.questionsAnswered || 0, activeCategories };
    });

    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(stats);
  } catch (error) {
    console.error('Failed to fetch stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

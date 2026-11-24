import express, { Request, Response } from 'express';
import { prisma } from '@trivioq/database';
import { requireSession } from '../middleware/firebase-auth';

const router = express.Router();

// ── PATCH /drops/:id/view ─────────────────────────────────────────────────────
// Called by the mobile client the moment a drop card is rendered on screen.
// Marks the drop as seen so the spaced-repetition engine can track it.
router.patch('/:id/view', requireSession, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { id } = req.params;

    const userDrop = await prisma.userDrop.findUnique({
      where: { id },
      select: { id: true, userId: true, isViewed: true },
    });

    if (!userDrop || userDrop.userId !== userId) {
      return res.status(404).json({ error: 'Drop not found' });
    }

    if (!userDrop.isViewed) {
      await prisma.userDrop.update({
        where: { id },
        data: { isViewed: true },
      });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('[drops/view] Failed to mark drop as viewed:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// NOTE: PATCH /:id/answer and a second POST /on-demand used to live here. They were
// removed: /answer bypassed the hint-cost and reveal-answer rules (use
// POST /:dropId/submit in drop.ts), and /on-demand was shadowed by drop.ts.

export default router;

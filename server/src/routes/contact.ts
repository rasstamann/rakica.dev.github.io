import { Router } from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { ContactEmailInput } from '../lib/mailer';
import { sendContactEmail } from '../lib/mailer';
import { contactRateLimiter } from '../lib/rateLimit';

export const contactSchema = z.object({
  senderEmail: z.string().trim().email().max(254),
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(5000),
});

export type SendContactEmail = (input: ContactEmailInput) => Promise<void>;

/**
 * The mailer is injected rather than reached for directly, so tests can supply a
 * stub without patching the module registry. A `mock.module` override is global to
 * the test process and outlives the file that registers it, which previously let a
 * mailer stub from this file's tests leak into `lib/mailer.test.ts` whenever the
 * runner happened to evaluate this file first.
 */
export function createContactHandler(
  sendEmail: SendContactEmail,
): (req: Request, res: Response) => Promise<void> {
  return async function postContactHandler(req: Request, res: Response): Promise<void> {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    try {
      await sendEmail(parsed.data);
      res.status(200).json({ success: true });
    } catch (err) {
      console.error('postContactHandler error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  };
}

export const postContactHandler = createContactHandler(sendContactEmail);

const router = Router();
router.post('/', contactRateLimiter, postContactHandler);

export default router;

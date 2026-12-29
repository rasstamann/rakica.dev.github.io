import { Router } from 'express';
import type { Request, Response } from 'express';
import Profile from '../models/Profile';
import type { IProfile } from '../models/Profile';
import { resolveLocale, ls } from '../lib/locale';
import type { SupportedLocale } from '../lib/locale';

export { resolveLocale };
export type { SupportedLocale };

export function flattenProfile(profile: IProfile, locale: SupportedLocale) {
  return {
    name: profile.name,
    tagline: ls(profile.tagline, locale),
    summary: ls(profile.summary, locale),
    links: profile.links,
    skills: profile.skills,
    experience: profile.experience.map((e) => ({
      company: e.company,
      role: ls(e.role, locale),
      startDate: e.startDate,
      endDate: e.endDate,
    })),
    education: profile.education.map((e) => ({
      institution: e.institution,
      degree: ls(e.degree, locale),
      ...(e.field ? { field: ls(e.field, locale) } : {}),
      startDate: e.startDate,
      endDate: e.endDate,
    })),
  };
}

/**
 * The narrow slice of a Mongoose model this handler uses. Declared structurally so the
 * real `Profile` model satisfies it and a test can pass a plain stub, without a
 * `mock.module` override — those are global to the test process and outlive the file
 * that registers them (see #16, #17, #23).
 */
export type ProfileFinder = {
  findOne: () => {
    select: (projection: string) => { lean: <R>() => PromiseLike<R | null> };
  };
};

export function createGetMeHandler(
  profiles: ProfileFinder,
): (req: Request, res: Response) => Promise<void> {
  return async function getMeHandler(req: Request, res: Response): Promise<void> {
    try {
      const locale = resolveLocale(req.query?.lang);
      const profile = await profiles.findOne().select('-_id -__v').lean<IProfile>();

      if (!profile) {
        res.status(404).json({ error: 'Profile not found' });
        return;
      }

      res.json(flattenProfile(profile, locale));
    } catch (err) {
      console.error('getMeHandler error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  };
}

export const getMeHandler = createGetMeHandler(Profile);

const router = Router();
router.get('/', getMeHandler);

export default router;

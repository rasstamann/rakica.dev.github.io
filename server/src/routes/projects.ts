import { Router } from 'express';
import type { Request, Response } from 'express';
import Project from '../models/Project';
import type { IProject } from '../models/Project';
import { resolveLocale, ls } from '../lib/locale';

function flattenProject(project: IProject, locale: ReturnType<typeof resolveLocale>) {
  return {
    slug: project.slug,
    title: project.title,
    description: ls(project.description, locale),
    techStack: project.techStack,
    ...(project.githubUrl ? { githubUrl: project.githubUrl } : {}),
    ...(project.liveUrl ? { liveUrl: project.liveUrl } : {}),
    ...(project.screenshotUrl ? { screenshotUrl: project.screenshotUrl } : {}),
    ...(project.status ? { status: project.status } : {}),
    order: project.order,
  };
}

/**
 * The narrow slice of a Mongoose model this handler uses. Declared structurally so the
 * real `Project` model satisfies it and a test can pass a plain stub, without a
 * `mock.module` override — those are global to the test process and outlive the file
 * that registers them (see #16, #17, #23).
 */
export type ProjectFinder = {
  find: () => {
    sort: (order: Record<string, 1 | -1>) => {
      select: (projection: string) => { lean: <R>() => PromiseLike<R | null> };
    };
  };
};

export function createGetProjectsHandler(
  projectsModel: ProjectFinder,
): (req: Request, res: Response) => Promise<void> {
  return async function getProjectsHandler(req: Request, res: Response): Promise<void> {
    try {
      const locale = resolveLocale(req.query?.lang);
      const projects = await projectsModel
        .find()
        .sort({ order: 1 })
        .select('-_id -__v')
        .lean<IProject[]>();

      res.json((projects ?? []).map((p) => flattenProject(p, locale)));
    } catch (err) {
      console.error('getProjectsHandler error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  };
}

export const getProjectsHandler = createGetProjectsHandler(Project);

export { flattenProject };

const router = Router();
router.get('/', getProjectsHandler);

export default router;

import { Router, Request, Response, NextFunction } from 'express';
import {
  saveProject,
  listProjects,
  loadProject,
  deleteProject,
} from '../services/blob.service';

const router = Router();

// GET /api/blob/projects — list all saved projects
router.get('/projects', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const projects = await listProjects();
    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

// POST /api/blob/projects — save or update a project
router.post('/projects', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = req.body?.project;
    if (!project) {
      res.status(400).json({ error: 'Missing project in request body' });
      return;
    }
    const result = await saveProject(project);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/blob/projects/:blobName — load a specific project
router.get('/projects/:blobName', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { blobName } = req.params;
    const project = await loadProject(`${blobName}.md`);
    res.json({ project });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/blob/projects/:blobName — delete a project
router.delete('/projects/:blobName', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { blobName } = req.params;
    await deleteProject(`${blobName}.md`);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;

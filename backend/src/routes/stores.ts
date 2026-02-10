import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { createStore, deleteStore, retryStore } from '../services/provisioner';
import { logger } from '../lib/logger';

const router = Router();

// List all stores
router.get('/stores', async (_req: Request, res: Response) => {
  try {
    const stores = await prisma.store.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    res.json(stores);
  } catch (err: any) {
    logger.error('Error listing stores', { error: err.message });
    res.status(500).json({ error: 'Failed to list stores' });
  }
});

// Get single store
router.get('/stores/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const store = await prisma.store.findUnique({
      where: { id },
    });
    if (!store || store.deletedAt) {
      res.status(404).json({ error: 'Store not found' });
      return;
    }
    res.json(store);
  } catch (err: any) {
    logger.error('Error getting store', { error: err.message });
    res.status(500).json({ error: 'Failed to get store' });
  }
});

// Create store
router.post('/stores', async (req: Request, res: Response) => {
  try {
    const { name, engine } = req.body;

    if (!name || typeof name !== 'string') {
      res.status(400).json({ error: 'Store name is required' });
      return;
    }

    // Validate name: alphanumeric + hyphens, max 20 chars
    if (!/^[a-zA-Z0-9-]{1,20}$/.test(name)) {
      res.status(400).json({ error: 'Store name must be alphanumeric with hyphens, max 20 chars' });
      return;
    }

    const validEngines = ['woocommerce', 'medusa'];
    if (engine && !validEngines.includes(engine)) {
      res.status(400).json({ error: `Engine must be one of: ${validEngines.join(', ')}` });
      return;
    }

    const store = await createStore(name, engine || 'woocommerce');
    res.status(201).json(store);
  } catch (err: any) {
    logger.error('Error creating store', { error: err.message });
    if (err.message.includes('Maximum store limit')) {
      res.status(429).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: err.message || 'Failed to create store' });
  }
});

// Retry failed store
router.post('/stores/:id/retry', async (req: Request, res: Response) => {
  try {
    const store = await retryStore(req.params.id as string);
    res.json(store);
  } catch (err: any) {
    logger.error('Error retrying store', { error: err.message });
    res.status(400).json({ error: err.message });
  }
});

// Delete store
router.delete('/stores/:id', async (req: Request, res: Response) => {
  try {
    await deleteStore(req.params.id as string);
    res.json({ message: 'Store deletion initiated' });
  } catch (err: any) {
    logger.error('Error deleting store', { error: err.message });
    res.status(400).json({ error: err.message });
  }
});

// Get audit log
router.get('/audit-log', async (_req: Request, res: Response) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(logs);
  } catch (err: any) {
    logger.error('Error listing audit log', { error: err.message });
    res.status(500).json({ error: 'Failed to list audit log' });
  }
});

export default router;

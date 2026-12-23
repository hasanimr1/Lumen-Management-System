import express from 'express';
import { db } from './store/db.js';
import { requireAdminOrPrincipal, requireAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import demosRoutes from './routes/demos.js';
import studentsRoutes from './routes/students.js';
import teachersRoutes from './routes/teachers.js';
import teacherPaymentsRoutes from './routes/teacherPayments.js';
import batchesRoutes from './routes/batches.js';
import schedulesRoutes from './routes/schedules.js';
import attendanceRoutes from './routes/attendance.js';
import feesRoutes from './routes/fees.js';
import testsRoutes from './routes/tests.js';
import exportRoutes from './routes/export.js';

/**
 * Create and configure the Express API router & middleware.
 */
export function createApiApp() {
  const app = express();

  // Origin-checked CORS middleware without wildcard fallback on authenticated endpoints
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      let allowed = false;
      try {
        const parsed = new URL(origin);
        allowed =
          parsed.host === req.headers.host ||
          parsed.hostname === 'localhost' ||
          parsed.hostname === '127.0.0.1';
      } catch {
        allowed = false;
      }
      if (allowed) {
        res.header('Access-Control-Allow-Origin', origin);
        res.header('Vary', 'Origin');
      }
    }
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      academy: 'Lumen Scholars Academy',
      revision: db.getRevision(),
    });
  });

  app.get('/api/events', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });

    const sendEvent = (eventName, data) => {
      if (res.writableEnded) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent('connected', {
      revision: db.getRevision(),
      timestamp: Date.now(),
    });

    const unsubscribe = db.subscribe((payload) => {
      sendEvent('data-changed', payload);
    });

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 25000);
    if (typeof heartbeat.unref === 'function') {
      heartbeat.unref();
    }

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  app.use('/api/auth', authRoutes);

  // Accessible to Admin, Principal, and Teacher (with route-level role scoping/scrubbing)
  app.use('/api/students', requireAuth, studentsRoutes);
  app.use('/api/batches', requireAuth, batchesRoutes);
  app.use('/api/attendance', requireAuth, attendanceRoutes);
  app.use('/api/teacher-payments', requireAuth, teacherPaymentsRoutes);

  // Admin & Principal only modules
  app.use('/api/dashboard', requireAuth, requireAdminOrPrincipal, dashboardRoutes);
  app.use('/api/demos', requireAuth, requireAdminOrPrincipal, demosRoutes);
  app.use('/api/teachers', requireAuth, requireAdminOrPrincipal, teachersRoutes);
  app.use('/api/schedules', requireAuth, requireAdminOrPrincipal, schedulesRoutes);
  app.use('/api/fees', requireAuth, requireAdminOrPrincipal, feesRoutes);
  app.use('/api/tests', requireAuth, requireAdminOrPrincipal, testsRoutes);
  app.use('/api/export', requireAuth, requireAdminOrPrincipal, exportRoutes);

  // Return JSON 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized error handler
  app.use((err, _req, res, _next) => {
    console.error('API Error:', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}

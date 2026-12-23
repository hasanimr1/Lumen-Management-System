import { Router } from 'express';
import { db } from '../store/db.js';
import { requireAdminOrPrincipal } from '../middleware/auth.js';
import { getLocalDateString } from '../utils/calculations.js';

const router = Router();

function summarizePayments(payments) {
  const totalPaid = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalPending = payments
    .filter((p) => p.status !== 'Paid')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  return {
    totalPaid,
    totalPending,
    count: payments.length,
  };
}

function sortPaymentsNewest(list) {
  return [...list].sort((a, b) => {
    const dateA = a.paidDate || a.createdAt || '';
    const dateB = b.paidDate || b.createdAt || '';
    if (dateB !== dateA) return String(dateB).localeCompare(String(dateA));
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

/**
 * GET /api/teacher-payments/my
 * Scoped strictly to the logged-in user's own teacherId.
 */
router.get('/my', (req, res) => {
  const teacherId = req.user?.teacherId;
  if (!teacherId) {
    return res.json({
      teacher: null,
      payments: [],
      summary: { totalPaid: 0, totalPending: 0, count: 0 },
    });
  }

  const teacher = db.getById('teachers', teacherId);
  const payments = sortPaymentsNewest(
    db.getAll('teacherPayments').filter((p) => p.teacherId === teacherId)
  );

  return res.json({
    teacher: teacher
      ? {
          id: teacher.id,
          name: teacher.name,
          subjects: teacher.subjects || [],
          status: teacher.status,
        }
      : null,
    payments,
    summary: summarizePayments(payments),
  });
});

/**
 * GET /api/teacher-payments
 * Admin & Principal view of all teacher salary records (optionally filtered by teacherId).
 */
router.get('/', requireAdminOrPrincipal, (req, res) => {
  const { teacherId } = req.query;
  const teachers = db.getAll('teachers');
  const all = db.getAll('teacherPayments');
  const filtered = teacherId ? all.filter((p) => p.teacherId === teacherId) : all;

  const enriched = sortPaymentsNewest(filtered).map((p) => {
    const tch = teachers.find((t) => t.id === p.teacherId);
    return {
      ...p,
      teacherName: tch?.name || 'Teacher',
    };
  });

  return res.json({
    payments: enriched,
    summary: summarizePayments(enriched),
  });
});

/**
 * POST /api/teacher-payments
 * Admin & Principal only: record a teacher salary payment or pending honorarium.
 */
router.post('/', requireAdminOrPrincipal, (req, res) => {
  const { teacherId, month, amount, status, method, paidDate, notes } = req.body || {};
  const teacher = db.getById('teachers', teacherId);
  if (!teacher) {
    return res.status(404).json({ error: 'Teacher not found.' });
  }
  const trimmedMonth = String(month || '').trim();
  const numericAmount = Number(amount);
  if (!trimmedMonth || !Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Valid month and positive amount (PKR) are required.' });
  }

  const normalizedStatus = status === 'Pending' ? 'Pending' : 'Paid';
  const payment = db.create(
    'teacherPayments',
    {
      teacherId,
      month: trimmedMonth,
      amount: Math.round(numericAmount),
      status: normalizedStatus,
      paidDate: normalizedStatus === 'Paid' ? paidDate || getLocalDateString() : null,
      method: String(method || 'Bank Transfer').trim() || 'Bank Transfer',
      notes: String(notes || '').trim(),
      createdAt: new Date().toISOString(),
    },
    'tpay'
  );

  return res.status(201).json({
    payment: {
      ...payment,
      teacherName: teacher.name,
    },
  });
});

/**
 * PATCH /api/teacher-payments/:id/pay
 * Admin & Principal only: mark a pending teacher payment as Paid.
 */
router.patch('/:id/pay', requireAdminOrPrincipal, (req, res) => {
  const { id } = req.params;
  const existing = db.getById('teacherPayments', id);
  if (!existing) {
    return res.status(404).json({ error: 'Teacher payment record not found.' });
  }

  const updated = db.update('teacherPayments', id, {
    status: 'Paid',
    paidDate: req.body?.paidDate || getLocalDateString(),
    method: req.body?.method ? String(req.body.method).trim() : existing.method,
  });

  return res.json({ payment: updated });
});

/**
 * DELETE /api/teacher-payments/:id
 * Admin & Principal only: remove a teacher payment record.
 */
router.delete('/:id', requireAdminOrPrincipal, (req, res) => {
  const removed = db.remove('teacherPayments', req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Teacher payment record not found.' });
  }
  return res.json({ deleted: removed });
});

export default router;

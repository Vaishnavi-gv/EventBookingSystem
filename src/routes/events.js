const express = require('express');
const { body, param } = require('express-validator');
const { pool } = require('../db/pool');
const { validateRequest } = require('../middleware/validateRequest');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, description, event_date AS date, total_capacity, remaining_tickets
       FROM events
       WHERE event_date >= NOW()
       ORDER BY event_date ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('title is required').isLength({ max: 255 }),
    body('date').notEmpty().withMessage('date is required').isISO8601(),
    body('capacity').isInt({ min: 1 }).withMessage('capacity must be a positive integer'),
    body('description').optional({ nullable: true }).isString().isLength({ max: 65535 }),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { title, date, capacity, description } = req.body;
      const cap = Number(capacity);
      const [result] = await pool.query(
        `INSERT INTO events (title, description, event_date, total_capacity, remaining_tickets)
         VALUES (?, ?, ?, ?, ?)`,
        [title, description ?? null, date, cap, cap]
      );
      const [rows] = await pool.query(
        `SELECT id, title, description, event_date AS date, total_capacity, remaining_tickets
         FROM events WHERE id = ?`,
        [result.insertId]
      );
      res.status(201).json({ success: true, data: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/attendance',
  [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer'),
    body('code').trim().notEmpty().withMessage('code is required').isLength({ max: 32 }),
  ],
  validateRequest,
  async (req, res, next) => {
    const eventId = Number(req.params.id);
    const code = req.body.code.trim();

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [bookings] = await connection.query(
        `SELECT b.id AS booking_id, b.user_id, b.event_id
         FROM bookings b
         WHERE b.booking_code = ? AND b.event_id = ?
         FOR UPDATE`,
        [code, eventId]
      );

      if (bookings.length === 0) {
        await connection.rollback();
        throw new AppError(
          'Invalid booking code for this event.',
          404,
          'BOOKING_NOT_FOUND'
        );
      }

      const booking = bookings[0];

      const [counts] = await connection.query(
        `SELECT COUNT(*) AS tickets_booked
         FROM bookings
         WHERE user_id = ? AND event_id = ?`,
        [booking.user_id, eventId]
      );

      const ticketsBooked = Number(counts[0].tickets_booked);

      try {
        await connection.query(
          `INSERT INTO event_attendance (user_id, event_id, booking_id)
           VALUES (?, ?, ?)`,
          [booking.user_id, eventId, booking.booking_id]
        );
      } catch (insertErr) {
        if (insertErr.code === 'ER_DUP_ENTRY') {
          await connection.rollback();
          throw new AppError(
            'This booking code has already been used for check-in.',
            409,
            'ALREADY_CHECKED_IN'
          );
        }
        throw insertErr;
      }

      await connection.commit();

      res.json({
        success: true,
        data: {
          eventId,
          userId: booking.user_id,
          bookingId: booking.booking_id,
          ticketsBooked,
        },
      });
    } catch (err) {
      await connection.rollback().catch(() => {});
      next(err);
    } finally {
      connection.release();
    }
  }
);

module.exports = router;

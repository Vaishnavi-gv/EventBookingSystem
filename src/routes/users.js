const express = require('express');
const { param } = require('express-validator');
const { pool } = require('../db/pool');
const { validateRequest } = require('../middleware/validateRequest');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

router.get(
  '/:id/bookings',
  [param('id').isInt({ min: 1 }).withMessage('id must be a positive integer')],
  validateRequest,
  async (req, res, next) => {
    const userId = Number(req.params.id);
    try {
      const [exists] = await pool.query('SELECT id FROM users WHERE id = ?', [userId]);
      if (exists.length === 0) {
        throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
      }

      const [rows] = await pool.query(
        `SELECT
           b.id AS bookingId,
           b.booking_code AS bookingCode,
           b.booking_date AS bookingDate,
           e.id AS eventId,
           e.title AS eventTitle,
           e.event_date AS eventDate,
           e.remaining_tickets AS eventRemainingTickets
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booking_date DESC`,
        [userId]
      );

      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

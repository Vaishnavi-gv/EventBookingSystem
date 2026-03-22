const express = require('express');
const { body } = require('express-validator');
const { validateRequest } = require('../middleware/validateRequest');
const { createBooking } = require('../services/bookingService');

const router = express.Router();

router.post(
  '/',
  [
    body('userId').isInt({ min: 1 }).withMessage('userId must be a positive integer'),
    body('eventId').isInt({ min: 1 }).withMessage('eventId must be a positive integer'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const userId = Number(req.body.userId);
      const eventId = Number(req.body.eventId);
      const result = await createBooking(userId, eventId);
      res.status(201).json({
        success: true,
        data: {
          bookingId: result.bookingId,
          bookingCode: result.bookingCode,
          userId: result.userId,
          eventId: result.eventId,
          remainingTickets: result.remainingTickets,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

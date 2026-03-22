const { nanoid } = require('nanoid');
const { pool } = require('../db/pool');
const { AppError } = require('../middleware/errorHandler');

async function createBooking(userId, eventId) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, remaining_tickets, event_date
       FROM events
       WHERE id = ?
       FOR UPDATE`,
      [eventId]
    );

    if (rows.length === 0) {
      await connection.rollback();
      throw new AppError('Event not found.', 404, 'NOT_FOUND');
    }

    const event = rows[0];
    const eventDate = new Date(event.event_date);
    if (eventDate.getTime() < Date.now()) {
      await connection.rollback();
      throw new AppError('Cannot book tickets for a past event.', 400, 'EVENT_PAST');
    }

    if (event.remaining_tickets < 1) {
      await connection.rollback();
      throw new AppError('No tickets available for this event.', 409, 'SOLD_OUT');
    }

    const [users] = await connection.query('SELECT id FROM users WHERE id = ?', [userId]);
    if (users.length === 0) {
      await connection.rollback();
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    const bookingCode = nanoid(12);

    const [result] = await connection.query(
      `INSERT INTO bookings (user_id, event_id, booking_code)
       VALUES (?, ?, ?)`,
      [userId, eventId, bookingCode]
    );

    const [updateResult] = await connection.query(
      `UPDATE events
       SET remaining_tickets = remaining_tickets - 1
       WHERE id = ? AND remaining_tickets >= 1`,
      [eventId]
    );

    if (updateResult.affectedRows !== 1) {
      await connection.rollback();
      throw new AppError('Ticket inventory conflict. Please try again.', 409, 'RACE_CONDITION');
    }

    const [updated] = await connection.query(
      'SELECT remaining_tickets FROM events WHERE id = ?',
      [eventId]
    );

    await connection.commit();

    return {
      bookingId: result.insertId,
      bookingCode,
      eventId,
      userId,
      remainingTickets: updated[0].remaining_tickets,
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

module.exports = { createBooking };

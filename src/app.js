const express = require('express');
const cors = require('cors');
const eventsRouter = require('./routes/events');
const bookingsRouter = require('./routes/bookings');
const usersRouter = require('./routes/users');
const { errorHandler, AppError } = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

app.use('/events', eventsRouter);
app.use('/bookings', bookingsRouter);
app.use('/users', usersRouter);

app.use((req, res, next) => {
  next(new AppError('Not found.', 404, 'NOT_FOUND'));
});

app.use(errorHandler);

module.exports = app;

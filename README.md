# Event Booking System

Mini Event Management API built with **Node.js**, **Express**, and **MySQL**. Users browse upcoming events, book tickets (with transactional inventory updates), receive a unique booking code, and can check in at the event using that code.

## Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [MySQL](https://dev.mysql.com/downloads/) 8.0+ (InnoDB; `CHECK` constraints supported)

## Database setup

1. Create a database and user (adjust names/passwords as needed):

   ```sql
   CREATE DATABASE event_booking CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'eventapp'@'localhost' IDENTIFIED BY 'your_secure_password';
   GRANT ALL PRIVILEGES ON event_booking.* TO 'eventapp'@'localhost';
   FLUSH PRIVILEGES;
   ```

2. Import the schema (primary submission artifact):

   ```bash
   mysql -u root -p event_booking < schema.sql
   ```

3. **Optional:** load sample users for testing:

   ```bash
   mysql -u root -p event_booking < seed.sql
   ```

   The API does not create users; insert rows into `users` (or use `seed.sql`) before calling `POST /bookings`.

## Application configuration

1. Copy the environment template and edit values:

   ```bash
   copy .env.example .env
   ```

   On Unix: `cp .env.example .env`

2. Set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to match your MySQL instance.

## Install and run

```bash
npm install
npm start
```

The server listens on `http://localhost:3000` by default (override with `PORT` in `.env`).

For development with auto-restart (Node 18+):

```bash
npm run dev
```

## API overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Liveness check |
| GET | `/events` | List upcoming events (`event_date >= NOW()`) |
| POST | `/events` | Create event (JSON: `title`, `date`, `capacity`, optional `description`) |
| POST | `/bookings` | Book one ticket (`userId`, `eventId`); returns unique `bookingCode` |
| GET | `/users/:id/bookings` | All bookings for a user |
| POST | `/events/:id/attendance` | Body: `{ "code": "<bookingCode>" }`; records check-in and returns `ticketsBooked` (count of that user’s bookings for the event) |

## OpenAPI (Swagger)

The OpenAPI 3 document is **`swagger.yaml`**. View it in [Swagger Editor](https://editor.swagger.io/) or import into Postman.

## Postman

Import **`postman_collection.json`** into Postman. Set the collection variable `baseUrl` if the server is not on `http://localhost:3000`.

## Design notes

- **Bookings:** `POST /bookings` runs in a transaction: the event row is locked with `SELECT ... FOR UPDATE`, availability is checked, a row is inserted into `bookings`, and `remaining_tickets` is decremented with `UPDATE ... WHERE remaining_tickets >= 1`. Conflicting concurrent requests receive `409` with code `SOLD_OUT` or `RACE_CONDITION`.
- **Attendance:** `POST /events/:id/attendance` validates the code for that event, inserts into `event_attendance` (one check-in per booking), and responds with how many tickets that user has booked for that event.

## Project layout

```
schema.sql              # MySQL DDL (submission)
seed.sql                # Optional sample users
swagger.yaml            # OpenAPI 3 spec
postman_collection.json # Postman collection
src/
  server.js             # HTTP server entry
  app.js                # Express app
  db/pool.js            # mysql2 connection pool
  routes/               # Route handlers
  services/             # Booking transaction logic
  middleware/           # Errors, validation
```

## License

MIT

# NEST_AWAY

NEST_AWAY is a simple Airbnb-style booking platform built with HTML, CSS, JavaScript, Node.js, Express, and MySQL. Guests can browse properties, book stays with transparent pricing, and manage their bookings. Owners can publish properties and earn by renting their spaces.

## Features

- Browse available properties with location, guest, and price filters.
- View clear nightly pricing, cleaning fees, capacity, bedrooms, and bathrooms.
- Book a property with server-side date conflict checks and total calculation.
- Look up bookings by email and cancel confirmed bookings.
- List new properties as an owner.
- Seeded MySQL database with sample owners and stays.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env
   ```

3. Update `.env` with your local MySQL username and password.

4. Create and seed the database:

   ```bash
   mysql -u root -p < database/schema.sql
   ```

5. Start the app:

   ```bash
   npm start
   ```

6. Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```text
.
├── database/schema.sql
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── server.js
├── package.json
└── .env.example
```

## API Routes

- `GET /api/properties` - List active properties with optional filters.
- `GET /api/properties/:id` - Get one property.
- `POST /api/properties` - Add a property as an owner.
- `GET /api/bookings?email=user@example.com` - Find guest bookings.
- `POST /api/bookings` - Create a confirmed booking.
- `PATCH /api/bookings/:id/cancel` - Cancel a booking for a guest email.
- `GET /api/health` - Check server and database connectivity.

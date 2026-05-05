require("dotenv").config();

const path = require("path");
const cors = require("cors");
const express = require("express");
const mysql = require("mysql2/promise");

const app = express();
const port = process.env.PORT || 3000;

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "nest_away",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function requiredFields(body, fields) {
  return fields.filter((field) => !body[field] && body[field] !== 0);
}

function nightsBetween(checkIn, checkOut) {
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
});

app.get("/api/properties", async (req, res) => {
  const { location = "", maxPrice, guests } = req.query;
  const filters = ["p.is_active = TRUE"];
  const values = [];

  if (location) {
    filters.push("(p.city LIKE ? OR p.state LIKE ? OR p.country LIKE ?)");
    const term = `%${location}%`;
    values.push(term, term, term);
  }

  if (maxPrice) {
    filters.push("p.price_per_night <= ?");
    values.push(Number(maxPrice));
  }

  if (guests) {
    filters.push("p.max_guests >= ?");
    values.push(Number(guests));
  }

  const [rows] = await pool.query(
    `SELECT p.*, o.name AS owner_name
     FROM properties p
     JOIN owners o ON o.id = p.owner_id
     WHERE ${filters.join(" AND ")}
     ORDER BY p.created_at DESC`,
    values
  );

  res.json(rows);
});

app.get("/api/properties/:id", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.*, o.name AS owner_name, o.email AS owner_email, o.phone AS owner_phone
     FROM properties p
     JOIN owners o ON o.id = p.owner_id
     WHERE p.id = ?`,
    [req.params.id]
  );

  if (!rows.length) {
    return res.status(404).json({ message: "Property not found" });
  }

  res.json(rows[0]);
});

app.post("/api/properties", async (req, res) => {
  const missing = requiredFields(req.body, [
    "ownerName",
    "ownerEmail",
    "title",
    "city",
    "state",
    "country",
    "pricePerNight",
    "maxGuests"
  ]);

  if (missing.length) {
    return res.status(400).json({ message: `Missing fields: ${missing.join(", ")}` });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [ownerResult] = await connection.query(
      `INSERT INTO owners (name, email, phone)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), phone = VALUES(phone), id = LAST_INSERT_ID(id)`,
      [req.body.ownerName, req.body.ownerEmail, req.body.ownerPhone || null]
    );

    const ownerId = ownerResult.insertId;
    const [propertyResult] = await connection.query(
      `INSERT INTO properties
        (owner_id, title, description, city, state, country, address, price_per_night, cleaning_fee, max_guests, bedrooms, bathrooms, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ownerId,
        req.body.title,
        req.body.description || "",
        req.body.city,
        req.body.state,
        req.body.country,
        req.body.address || "",
        Number(req.body.pricePerNight),
        Number(req.body.cleaningFee || 0),
        Number(req.body.maxGuests),
        Number(req.body.bedrooms || 1),
        Number(req.body.bathrooms || 1),
        req.body.imageUrl || ""
      ]
    );

    await connection.commit();
    res.status(201).json({ id: propertyResult.insertId, message: "Property listed successfully" });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ message: error.message });
  } finally {
    connection.release();
  }
});

app.get("/api/bookings", async (req, res) => {
  const { email = "" } = req.query;

  if (!email) {
    return res.status(400).json({ message: "Email is required" });
  }

  const [rows] = await pool.query(
    `SELECT b.*, p.title, p.city, p.state, p.country, p.image_url
     FROM bookings b
     JOIN properties p ON p.id = b.property_id
     WHERE b.guest_email = ?
     ORDER BY b.created_at DESC`,
    [email]
  );

  res.json(rows);
});

app.post("/api/bookings", async (req, res) => {
  const missing = requiredFields(req.body, [
    "propertyId",
    "guestName",
    "guestEmail",
    "checkIn",
    "checkOut",
    "guests"
  ]);

  if (missing.length) {
    return res.status(400).json({ message: `Missing fields: ${missing.join(", ")}` });
  }

  const nights = nightsBetween(req.body.checkIn, req.body.checkOut);
  if (nights < 1) {
    return res.status(400).json({ message: "Check-out must be after check-in" });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [properties] = await connection.query(
      "SELECT price_per_night, cleaning_fee, max_guests FROM properties WHERE id = ? AND is_active = TRUE",
      [req.body.propertyId]
    );

    if (!properties.length) {
      await connection.rollback();
      return res.status(404).json({ message: "Property is not available" });
    }

    const property = properties[0];
    if (Number(req.body.guests) > property.max_guests) {
      await connection.rollback();
      return res.status(400).json({ message: "Guest count exceeds property capacity" });
    }

    const [overlaps] = await connection.query(
      `SELECT id FROM bookings
       WHERE property_id = ?
       AND status IN ('pending', 'confirmed')
       AND check_in < ?
       AND check_out > ?`,
      [req.body.propertyId, req.body.checkOut, req.body.checkIn]
    );

    if (overlaps.length) {
      await connection.rollback();
      return res.status(409).json({ message: "Those dates are already booked" });
    }

    const subtotal = Number(property.price_per_night) * nights;
    const totalPrice = subtotal + Number(property.cleaning_fee);

    const [bookingResult] = await connection.query(
      `INSERT INTO bookings
        (property_id, guest_name, guest_email, guest_phone, check_in, check_out, guests, total_price, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`,
      [
        req.body.propertyId,
        req.body.guestName,
        req.body.guestEmail,
        req.body.guestPhone || null,
        req.body.checkIn,
        req.body.checkOut,
        Number(req.body.guests),
        totalPrice
      ]
    );

    await connection.commit();
    res.status(201).json({
      id: bookingResult.insertId,
      nights,
      totalPrice,
      message: "Booking confirmed"
    });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ message: error.message });
  } finally {
    connection.release();
  }
});

app.patch("/api/bookings/:id/cancel", async (req, res) => {
  const [result] = await pool.query(
    "UPDATE bookings SET status = 'cancelled' WHERE id = ? AND guest_email = ?",
    [req.params.id, req.body.email]
  );

  if (!result.affectedRows) {
    return res.status(404).json({ message: "Booking not found for that email" });
  }

  res.json({ message: "Booking cancelled" });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(port, () => {
  console.log(`NEST_AWAY is running at http://localhost:${port}`);
});

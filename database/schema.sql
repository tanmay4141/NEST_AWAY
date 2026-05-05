CREATE DATABASE IF NOT EXISTS nest_away;
USE nest_away;

DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS properties;
DROP TABLE IF EXISTS owners;

CREATE TABLE owners (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(40),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE properties (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  description TEXT,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  country VARCHAR(100) NOT NULL,
  address VARCHAR(255),
  price_per_night DECIMAL(10, 2) NOT NULL,
  cleaning_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
  max_guests INT NOT NULL,
  bedrooms INT NOT NULL DEFAULT 1,
  bathrooms INT NOT NULL DEFAULT 1,
  image_url VARCHAR(500),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_properties_owner
    FOREIGN KEY (owner_id) REFERENCES owners(id)
    ON DELETE CASCADE
);

CREATE TABLE bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  property_id INT NOT NULL,
  guest_name VARCHAR(120) NOT NULL,
  guest_email VARCHAR(160) NOT NULL,
  guest_phone VARCHAR(40),
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INT NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  status ENUM('pending', 'confirmed', 'cancelled') NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bookings_property
    FOREIGN KEY (property_id) REFERENCES properties(id)
    ON DELETE CASCADE,
  INDEX idx_booking_lookup (guest_email),
  INDEX idx_booking_dates (property_id, check_in, check_out, status)
);

INSERT INTO owners (name, email, phone) VALUES
  ('Ava Patel', 'ava.host@example.com', '+1 555 0101'),
  ('Noah Rivera', 'noah.host@example.com', '+1 555 0102'),
  ('Maya Chen', 'maya.host@example.com', '+1 555 0103');

INSERT INTO properties
  (owner_id, title, description, city, state, country, address, price_per_night, cleaning_fee, max_guests, bedrooms, bathrooms, image_url)
VALUES
  (
    1,
    'Garden loft near the arts district',
    'A bright loft with a quiet patio, fast Wi-Fi, and walkable cafes nearby.',
    'Austin',
    'Texas',
    'United States',
    '110 Willow Street',
    145,
    35,
    3,
    1,
    1,
    'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=900&q=80'
  ),
  (
    2,
    'Lakeview family apartment',
    'Two bedrooms, a full kitchen, and a calm view for longer family stays.',
    'Seattle',
    'Washington',
    'United States',
    '48 Harbor Lane',
    220,
    50,
    5,
    2,
    2,
    'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80'
  ),
  (
    3,
    'Minimal studio by transit',
    'A compact, clean studio designed for easy city access and simple check-in.',
    'Chicago',
    'Illinois',
    'United States',
    '22 Maple Avenue',
    98,
    20,
    2,
    1,
    1,
    'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80'
  );

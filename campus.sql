-- Sample campus names for the FindIt classroom prototype.
-- Enable foreign keys on every new SQLite connection.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS buildings (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS locations (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  building_id INTEGER NOT NULL REFERENCES buildings(id)
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

INSERT OR IGNORE INTO buildings (id, name) VALUES
  (1, 'Academic Block'), (2, 'Student Centre'), (3, 'Sports Centre'), (4, 'Campus');
INSERT OR IGNORE INTO locations (id, name, building_id) VALUES
  (1, 'Library', 1), (2, 'Room 213', 1), (3, 'Computer Lab', 1),
  (4, 'Canteen', 2), (5, 'Auditorium', 2), (6, 'Kabaddi Court', 3),
  (7, 'Other campus location', 4);
INSERT OR IGNORE INTO categories (id, name) VALUES
  (1, 'Electronics'), (2, 'Bottles'), (3, 'Stationery'), (4, 'Accessories'), (5, 'Bags');

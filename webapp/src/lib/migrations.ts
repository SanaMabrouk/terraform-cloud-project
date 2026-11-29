import "server-only";

/**
 * Versioned database migrations, applied in order, each exactly once.
 * The applied versions are recorded in the `schema_migrations` table, so every instance
 * (and every environment: dev, test, prod) converges to the same schema automatically.
 * Never edit a migration that has already shipped: add a new one instead.
 */
export type Migration = { version: number; name: string; sql: string };

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "create phones table",
    sql: `
      CREATE TABLE IF NOT EXISTS phones (
        id          SERIAL PRIMARY KEY,
        brand       VARCHAR(50)    NOT NULL,
        model       VARCHAR(80)    NOT NULL,
        storage_gb  INTEGER        NOT NULL CHECK (storage_gb > 0),
        price       NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
        created_at  TIMESTAMPTZ    NOT NULL DEFAULT now()
      );`,
  },
  {
    version: 2,
    name: "catalog fields: color, old price, stock, description, image, updated_at",
    sql: `
      ALTER TABLE phones
        ADD COLUMN IF NOT EXISTS color            VARCHAR(30)    NOT NULL DEFAULT 'Black',
        ADD COLUMN IF NOT EXISTS compare_at_price NUMERIC(10, 2),
        ADD COLUMN IF NOT EXISTS stock            INTEGER        NOT NULL DEFAULT 10,
        ADD COLUMN IF NOT EXISTS description      TEXT           NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS image_url        TEXT,
        ADD COLUMN IF NOT EXISTS updated_at       TIMESTAMPTZ    NOT NULL DEFAULT now();
      ALTER TABLE phones ADD CONSTRAINT phones_stock_check CHECK (stock >= 0);
      ALTER TABLE phones ADD CONSTRAINT phones_compare_at_check
        CHECK (compare_at_price IS NULL OR compare_at_price > price);
      CREATE INDEX IF NOT EXISTS phones_brand_idx ON phones (brand);
      CREATE INDEX IF NOT EXISTS phones_price_idx ON phones (price);`,
  },
  {
    version: 3,
    name: "admin users and server-side sessions",
    sql: `
      CREATE TABLE IF NOT EXISTS admin_users (
        id            SERIAL PRIMARY KEY,
        email         VARCHAR(254) NOT NULL UNIQUE,
        password_hash TEXT         NOT NULL,
        created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash CHAR(64)    PRIMARY KEY,
        admin_id   INTEGER     NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS admin_sessions_expires_idx ON admin_sessions (expires_at);`,
  },
  {
    version: 4,
    name: "demo catalog (skips products that already exist)",
    sql: `
      INSERT INTO phones (brand, model, storage_gb, price, compare_at_price, color, stock, description)
      SELECT s.brand, s.model, s.storage_gb, s.price, s.compare_at, s.color, s.stock, s.description
      FROM (VALUES
        ('Apple',    'iPhone 15 Pro Max',     256, 1319.00, 1499.00, 'Titanium', 12, 'Flagship with the largest display and the most advanced camera system of the range.'),
        ('Apple',    'iPhone 15 Pro',         128, 1089.00, NULL,    'Black',     8, 'Pro camera system and titanium design in a compact size.'),
        ('Apple',    'iPhone 15 Plus',        128,  947.00, NULL,    'Pink',      5, 'Large display and long battery life.'),
        ('Apple',    'iPhone 15',             128,  969.00, NULL,    'Blue',     14, 'The essential iPhone with a dual camera.'),
        ('Apple',    'iPhone 14',             128,  699.00,  799.00, 'Blue',      3, 'Previous generation at a lower price.'),
        ('Samsung',  'Galaxy S24 Ultra',      256, 1259.00, 1449.00, 'Titanium',  7, 'Top of the range with a built-in stylus and a 200 MP camera.'),
        ('Samsung',  'Galaxy S24+',           256,  999.00, NULL,    'Purple',    9, 'Large screen flagship with fast charging.'),
        ('Samsung',  'Galaxy S24',            256,  899.00, NULL,    'Black',    11, 'Compact flagship with a bright display.'),
        ('Samsung',  'Galaxy A55',            128,  449.00, NULL,    'Blue',     20, 'Mid-range phone with a large battery.'),
        ('Samsung',  'Galaxy Z Flip5',        256,  899.00, 1199.00, 'Green',     2, 'Foldable phone that fits in any pocket.'),
        ('Google',   'Pixel 8 Pro',           128,  899.00, 1099.00, 'Blue',      6, 'Advanced computational photography and seven years of updates.'),
        ('Google',   'Pixel 8',               128,  699.00, NULL,    'Black',    13, 'Clean Android experience with a great camera.'),
        ('Google',   'Pixel 8a',              128,  499.00, NULL,    'Green',    15, 'Affordable Pixel with the same smart features.'),
        ('OnePlus',  '12',                    256,  899.00,  969.00, 'Green',    10, 'Very fast charging and a smooth display.'),
        ('OnePlus',  'Nord 4',                256,  449.00, NULL,    'Silver',    0, 'Metal unibody design at a mid-range price.'),
        ('Xiaomi',   '14',                    256,  799.00, NULL,    'White',     4, 'Compact flagship with a Leica camera.'),
        ('Xiaomi',   'Redmi Note 13 Pro',     256,  329.00,  379.00, 'Purple',   25, 'Best value for money with a 200 MP camera.'),
        ('Fairphone','Fairphone 5',           256,  699.00, NULL,    'Blue',      9, 'Repairable and sustainable phone with long-term support.'),
        ('Nokia',    'G42',                   128,  199.00, NULL,    'Purple',   18, 'Budget phone that you can repair yourself.'),
        ('Motorola', 'Edge 50 Pro',           512,  599.00,  699.00, 'Black',    11, 'Curved display and fast charging.'),
        ('Oppo',     'Find X5',               256,  549.00, NULL,    'White',     0, 'Elegant design with a strong camera.')
      ) AS s (brand, model, storage_gb, price, compare_at, color, stock, description)
      WHERE NOT EXISTS (SELECT 1 FROM phones p WHERE p.brand = s.brand AND p.model = s.model);`,
  },
];

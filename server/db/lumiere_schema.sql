-- Lumière Nail Spa
-- Paste this whole file into pgAdmin Query Tool and run it.
-- Safe to run more than once: it creates missing tables and columns,
-- and does not drop tables or delete existing rows.
-- Covers login, services, booking, staff/artists, customers, inspo,
-- shop, reviews with photos, payments, deposits, reports, dashboard,
-- contact messages, gift cards, memberships and FAQs.

BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE OR REPLACE FUNCTION public.norm_phone(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p IS NULL THEN NULL
    ELSE (
      SELECT CASE
        WHEN d ~ '^254[17][0-9]{8}$' THEN d
        WHEN d ~ '^0[17][0-9]{8}$'   THEN '254' || substr(d, 2)
        WHEN d ~ '^[17][0-9]{8}$'    THEN '254' || d
        ELSE NULLIF(d, '')
      END
      FROM (SELECT regexp_replace(p, '\D', '', 'g') AS d) x
    )
  END
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.bk_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE SEQUENCE IF NOT EXISTS shop_order_seq;

CREATE SEQUENCE IF NOT EXISTS booking_events_id_seq;
CREATE SEQUENCE IF NOT EXISTS booking_services_id_seq;
CREATE SEQUENCE IF NOT EXISTS bookings_id_seq2;
CREATE SEQUENCE IF NOT EXISTS contact_messages_id_seq;
CREATE SEQUENCE IF NOT EXISTS customers_id_seq;
CREATE SEQUENCE IF NOT EXISTS deposits_id_seq;
CREATE SEQUENCE IF NOT EXISTS enquiries_id_seq;
CREATE SEQUENCE IF NOT EXISTS inspo_photos_id_seq;
CREATE SEQUENCE IF NOT EXISTS payments_id_seq1;
CREATE SEQUENCE IF NOT EXISTS reviews_id_seq;
CREATE SEQUENCE IF NOT EXISTS services_id_seq;
CREATE SEQUENCE IF NOT EXISTS shop_categories_id_seq;
CREATE SEQUENCE IF NOT EXISTS shop_order_items_id_seq;
CREATE SEQUENCE IF NOT EXISTS shop_orders_id_seq;
CREATE SEQUENCE IF NOT EXISTS shop_products_id_seq;
CREATE SEQUENCE IF NOT EXISTS shop_stock_log_id_seq;
CREATE SEQUENCE IF NOT EXISTS shop_variants_id_seq;
CREATE SEQUENCE IF NOT EXISTS staff_id_seq;
CREATE SEQUENCE IF NOT EXISTS users_id_seq;

CREATE TABLE IF NOT EXISTS artists (
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT,
  cats TEXT[] DEFAULT '{}'::text[] NOT NULL,
  bio TEXT,
  sort_order INTEGER DEFAULT 0 NOT NULL
);

ALTER TABLE artists ADD COLUMN IF NOT EXISTS id TEXT;
ALTER TABLE artists ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE artists ADD COLUMN IF NOT EXISTS role TEXT;
ALTER TABLE artists ADD COLUMN IF NOT EXISTS cats TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE artists ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE artists ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0 NOT NULL;

CREATE TABLE IF NOT EXISTS bk_artist_expertise (
  artist_id VARCHAR(20) NOT NULL,
  service_id VARCHAR(20) NOT NULL
);

ALTER TABLE bk_artist_expertise ADD COLUMN IF NOT EXISTS artist_id VARCHAR(20);
ALTER TABLE bk_artist_expertise ADD COLUMN IF NOT EXISTS service_id VARCHAR(20);

CREATE TABLE IF NOT EXISTS bk_artist_hours (
  artist_id VARCHAR(20) NOT NULL,
  dow SMALLINT NOT NULL,
  is_on BOOLEAN DEFAULT true NOT NULL,
  start_time TIME DEFAULT '09:00:00'::time without time zone NOT NULL,
  end_time TIME DEFAULT '17:30:00'::time without time zone NOT NULL
);

ALTER TABLE bk_artist_hours ADD COLUMN IF NOT EXISTS artist_id VARCHAR(20);
ALTER TABLE bk_artist_hours ADD COLUMN IF NOT EXISTS dow SMALLINT;
ALTER TABLE bk_artist_hours ADD COLUMN IF NOT EXISTS is_on BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE bk_artist_hours ADD COLUMN IF NOT EXISTS start_time TIME DEFAULT '09:00:00'::time without time zone NOT NULL;
ALTER TABLE bk_artist_hours ADD COLUMN IF NOT EXISTS end_time TIME DEFAULT '17:30:00'::time without time zone NOT NULL;

CREATE TABLE IF NOT EXISTS bk_artist_leaves (
  id VARCHAR(20) NOT NULL,
  artist_id VARCHAR(20) NOT NULL,
  date_from DATE NOT NULL,
  date_to DATE NOT NULL,
  status VARCHAR(10) DEFAULT 'Pending'::character varying NOT NULL
);

ALTER TABLE bk_artist_leaves ADD COLUMN IF NOT EXISTS id VARCHAR(20);
ALTER TABLE bk_artist_leaves ADD COLUMN IF NOT EXISTS artist_id VARCHAR(20);
ALTER TABLE bk_artist_leaves ADD COLUMN IF NOT EXISTS date_from DATE;
ALTER TABLE bk_artist_leaves ADD COLUMN IF NOT EXISTS date_to DATE;
ALTER TABLE bk_artist_leaves ADD COLUMN IF NOT EXISTS status VARCHAR(10) DEFAULT 'Pending'::character varying NOT NULL;

CREATE TABLE IF NOT EXISTS bk_artists (
  id VARCHAR(20) NOT NULL,
  name VARCHAR(100) NOT NULL,
  active BOOLEAN DEFAULT true NOT NULL,
  max_per_day INTEGER DEFAULT 8 NOT NULL
);

ALTER TABLE bk_artists ADD COLUMN IF NOT EXISTS id VARCHAR(20);
ALTER TABLE bk_artists ADD COLUMN IF NOT EXISTS name VARCHAR(100);
ALTER TABLE bk_artists ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE bk_artists ADD COLUMN IF NOT EXISTS max_per_day INTEGER DEFAULT 8 NOT NULL;

CREATE TABLE IF NOT EXISTS bk_bookings (
  id VARCHAR(20) NOT NULL,
  customer VARCHAR(120) NOT NULL,
  phone VARCHAR(40) DEFAULT ''::character varying NOT NULL,
  service_id VARCHAR(20) NOT NULL,
  artist_id VARCHAR(20),
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  mins INTEGER NOT NULL,
  price NUMERIC DEFAULT 0 NOT NULL,
  deposit NUMERIC DEFAULT 0 NOT NULL,
  deposit_paid BOOLEAN DEFAULT false NOT NULL,
  status VARCHAR(10) DEFAULT 'Confirmed'::character varying NOT NULL,
  source VARCHAR(20) DEFAULT 'Phone'::character varying NOT NULL,
  allergy VARCHAR(255) DEFAULT ''::character varying NOT NULL,
  note TEXT,
  cancel_reason VARCHAR(60),
  paid_amount NUMERIC,
  paid_method VARCHAR(30),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS id VARCHAR(20);
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS customer VARCHAR(120);
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS phone VARCHAR(40) DEFAULT ''::character varying NOT NULL;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS service_id VARCHAR(20);
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS artist_id VARCHAR(20);
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS booking_date DATE;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS start_time TIME;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS mins INTEGER;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS price NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS deposit NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS deposit_paid BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS status VARCHAR(10) DEFAULT 'Confirmed'::character varying NOT NULL;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS source VARCHAR(20) DEFAULT 'Phone'::character varying NOT NULL;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS allergy VARCHAR(255) DEFAULT ''::character varying NOT NULL;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS note TEXT;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS cancel_reason VARCHAR(60);
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS paid_amount NUMERIC;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS paid_method VARCHAR(30);
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE bk_bookings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS bk_services (
  id VARCHAR(20) NOT NULL,
  name VARCHAR(100) NOT NULL,
  mins INTEGER NOT NULL,
  price NUMERIC NOT NULL
);

ALTER TABLE bk_services ADD COLUMN IF NOT EXISTS id VARCHAR(20);
ALTER TABLE bk_services ADD COLUMN IF NOT EXISTS name VARCHAR(100);
ALTER TABLE bk_services ADD COLUMN IF NOT EXISTS mins INTEGER;
ALTER TABLE bk_services ADD COLUMN IF NOT EXISTS price NUMERIC;

CREATE TABLE IF NOT EXISTS bk_waitlist (
  id VARCHAR(20) NOT NULL,
  customer VARCHAR(120) NOT NULL,
  phone VARCHAR(40) DEFAULT ''::character varying NOT NULL,
  service_id VARCHAR(20) NOT NULL,
  artist_id VARCHAR(20),
  preferred_date DATE,
  time_window VARCHAR(20) DEFAULT 'Any time'::character varying NOT NULL,
  added_on DATE NOT NULL,
  status VARCHAR(10) DEFAULT 'Waiting'::character varying NOT NULL
);

ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS id VARCHAR(20);
ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS customer VARCHAR(120);
ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS phone VARCHAR(40) DEFAULT ''::character varying NOT NULL;
ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS service_id VARCHAR(20);
ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS artist_id VARCHAR(20);
ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS preferred_date DATE;
ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS time_window VARCHAR(20) DEFAULT 'Any time'::character varying NOT NULL;
ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS added_on DATE;
ALTER TABLE bk_waitlist ADD COLUMN IF NOT EXISTS status VARCHAR(10) DEFAULT 'Waiting'::character varying NOT NULL;

CREATE TABLE IF NOT EXISTS booking_events (
  id BIGINT DEFAULT nextval('booking_events_id_seq'::regclass) NOT NULL,
  booking_id BIGINT NOT NULL,
  event TEXT NOT NULL,
  detail JSONB DEFAULT '{}'::jsonb NOT NULL,
  user_id BIGINT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE booking_events ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('booking_events_id_seq'::regclass) NOT NULL;
ALTER TABLE booking_events ADD COLUMN IF NOT EXISTS booking_id BIGINT;
ALTER TABLE booking_events ADD COLUMN IF NOT EXISTS event TEXT;
ALTER TABLE booking_events ADD COLUMN IF NOT EXISTS detail JSONB DEFAULT '{}'::jsonb NOT NULL;
ALTER TABLE booking_events ADD COLUMN IF NOT EXISTS user_id BIGINT;
ALTER TABLE booking_events ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS booking_services (
  id BIGINT DEFAULT nextval('booking_services_id_seq'::regclass) NOT NULL,
  booking_id BIGINT NOT NULL,
  service_id BIGINT,
  name TEXT NOT NULL,
  duration_minutes INTEGER DEFAULT 0 NOT NULL,
  price NUMERIC DEFAULT 0 NOT NULL
);

ALTER TABLE booking_services ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('booking_services_id_seq'::regclass) NOT NULL;
ALTER TABLE booking_services ADD COLUMN IF NOT EXISTS booking_id BIGINT;
ALTER TABLE booking_services ADD COLUMN IF NOT EXISTS service_id BIGINT;
ALTER TABLE booking_services ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE booking_services ADD COLUMN IF NOT EXISTS duration_minutes INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE booking_services ADD COLUMN IF NOT EXISTS price NUMERIC DEFAULT 0 NOT NULL;

CREATE TABLE IF NOT EXISTS booking_settings (
  id INTEGER NOT NULL,
  deposit_required BOOLEAN DEFAULT true NOT NULL,
  deposit_type TEXT DEFAULT 'percent'::text NOT NULL,
  deposit_amount NUMERIC DEFAULT 30 NOT NULL,
  deposit_floor NUMERIC DEFAULT 500 NOT NULL,
  deposit_round_to NUMERIC DEFAULT 50 NOT NULL,
  hold_minutes INTEGER DEFAULT 15 NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE booking_settings ADD COLUMN IF NOT EXISTS id INTEGER;
ALTER TABLE booking_settings ADD COLUMN IF NOT EXISTS deposit_required BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE booking_settings ADD COLUMN IF NOT EXISTS deposit_type TEXT DEFAULT 'percent'::text NOT NULL;
ALTER TABLE booking_settings ADD COLUMN IF NOT EXISTS deposit_amount NUMERIC DEFAULT 30 NOT NULL;
ALTER TABLE booking_settings ADD COLUMN IF NOT EXISTS deposit_floor NUMERIC DEFAULT 500 NOT NULL;
ALTER TABLE booking_settings ADD COLUMN IF NOT EXISTS deposit_round_to NUMERIC DEFAULT 50 NOT NULL;
ALTER TABLE booking_settings ADD COLUMN IF NOT EXISTS hold_minutes INTEGER DEFAULT 15 NOT NULL;
ALTER TABLE booking_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT DEFAULT nextval('bookings_id_seq2'::regclass) NOT NULL,
  legacy_ref TEXT,
  customer_id BIGINT,
  staff_id BIGINT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER DEFAULT 0 NOT NULL,
  subtotal NUMERIC DEFAULT 0 NOT NULL,
  total NUMERIC DEFAULT 0 NOT NULL,
  deposit_amount NUMERIC DEFAULT 0 NOT NULL,
  status TEXT DEFAULT 'pending'::text NOT NULL,
  source TEXT DEFAULT 'website'::text NOT NULL,
  time_known BOOLEAN DEFAULT true NOT NULL,
  contact_name TEXT DEFAULT ''::text NOT NULL,
  contact_phone TEXT DEFAULT ''::text NOT NULL,
  hold_until TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  ref TEXT,
  place TEXT DEFAULT 'studio'::text NOT NULL,
  area TEXT,
  landmark TEXT,
  look TEXT,
  receipt TEXT,
  notified_new TEXT,
  notified_paid TEXT
);

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('bookings_id_seq2'::regclass) NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS legacy_ref TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS customer_id BIGINT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS staff_id BIGINT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS duration_minutes INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS subtotal NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS total NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deposit_amount NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending'::text NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'website'::text NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS time_known BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS contact_name TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS contact_phone TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS hold_until TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS ref TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS place TEXT DEFAULT 'studio'::text NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS area TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS landmark TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS look TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS receipt TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS notified_new TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS notified_paid TEXT;

CREATE TABLE IF NOT EXISTS business_profile (
  id INTEGER NOT NULL,
  name TEXT DEFAULT ''::text NOT NULL,
  timezone TEXT DEFAULT 'Africa/Nairobi'::text NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE business_profile ADD COLUMN IF NOT EXISTS id INTEGER;
ALTER TABLE business_profile ADD COLUMN IF NOT EXISTS name TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE business_profile ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'Africa/Nairobi'::text NOT NULL;
ALTER TABLE business_profile ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER DEFAULT nextval('contact_messages_id_seq'::regclass) NOT NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(30),
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('contact_messages_id_seq'::regclass) NOT NULL;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS name VARCHAR(100);
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS message TEXT;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS customer_notes (
  key TEXT NOT NULL,
  note TEXT DEFAULT ''::text NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_by INTEGER
);

ALTER TABLE customer_notes ADD COLUMN IF NOT EXISTS key TEXT;
ALTER TABLE customer_notes ADD COLUMN IF NOT EXISTS note TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE customer_notes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE customer_notes ADD COLUMN IF NOT EXISTS updated_by INTEGER;

CREATE TABLE IF NOT EXISTS customers (
  id BIGINT DEFAULT nextval('customers_id_seq'::regclass) NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  phone_e164 TEXT GENERATED ALWAYS AS (NULLIF(regexp_replace(phone, '[^0-9+]'::text, ''::text, 'g'::text), ''::text)) STORED,
  email TEXT,
  area TEXT DEFAULT ''::text NOT NULL,
  source TEXT DEFAULT 'Website'::text NOT NULL,
  preferred_staff_id BIGINT,
  tags TEXT[] DEFAULT '{}'::text[] NOT NULL,
  notes TEXT DEFAULT ''::text NOT NULL,
  status TEXT DEFAULT 'active'::text NOT NULL,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE customers ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('customers_id_seq'::regclass) NOT NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS phone_e164 TEXT GENERATED ALWAYS AS (NULLIF(regexp_replace(phone, '[^0-9+]'::text, ''::text, 'g'::text), ''::text)) STORED;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS area TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'Website'::text NOT NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS preferred_staff_id BIGINT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active'::text NOT NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS deposits (
  id BIGINT DEFAULT nextval('deposits_id_seq'::regclass) NOT NULL,
  booking_id BIGINT NOT NULL,
  amount NUMERIC NOT NULL,
  due_at TIMESTAMPTZ,
  status TEXT DEFAULT 'requested'::text NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE deposits ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('deposits_id_seq'::regclass) NOT NULL;
ALTER TABLE deposits ADD COLUMN IF NOT EXISTS booking_id BIGINT;
ALTER TABLE deposits ADD COLUMN IF NOT EXISTS amount NUMERIC;
ALTER TABLE deposits ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ;
ALTER TABLE deposits ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'requested'::text NOT NULL;
ALTER TABLE deposits ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS enquiries (
  id BIGINT DEFAULT nextval('enquiries_id_seq'::regclass) NOT NULL,
  customer_id BIGINT NOT NULL,
  channel TEXT NOT NULL,
  message TEXT NOT NULL,
  interest_service_id BIGINT,
  status TEXT DEFAULT 'New'::text NOT NULL,
  replied_at TIMESTAMPTZ,
  created_by BIGINT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('enquiries_id_seq'::regclass) NOT NULL;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS customer_id BIGINT;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS channel TEXT;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS message TEXT;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS interest_service_id BIGINT;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'New'::text NOT NULL;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS created_by BIGINT;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS followup_dismissals (
  key TEXT NOT NULL,
  dismissed_by BIGINT,
  dismissed_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE followup_dismissals ADD COLUMN IF NOT EXISTS key TEXT;
ALTER TABLE followup_dismissals ADD COLUMN IF NOT EXISTS dismissed_by BIGINT;
ALTER TABLE followup_dismissals ADD COLUMN IF NOT EXISTS dismissed_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS inspo_photos (
  id INTEGER DEFAULT nextval('inspo_photos_id_seq'::regclass) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(200) DEFAULT ''::character varying NOT NULL,
  alt VARCHAR(200) DEFAULT ''::character varying NOT NULL,
  image TEXT DEFAULT ''::text NOT NULL,
  tags TEXT[] DEFAULT '{}'::text[] NOT NULL,
  service_id VARCHAR(20) DEFAULT ''::character varying NOT NULL,
  artist_id VARCHAR(20) DEFAULT ''::character varying NOT NULL,
  featured BOOLEAN DEFAULT false NOT NULL,
  status VARCHAR(10) DEFAULT 'Draft'::character varying NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL,
  created_by INTEGER,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('inspo_photos_id_seq'::regclass) NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS title VARCHAR(120);
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS description VARCHAR(200) DEFAULT ''::character varying NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS alt VARCHAR(200) DEFAULT ''::character varying NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS image TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS service_id VARCHAR(20) DEFAULT ''::character varying NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS artist_id VARCHAR(20) DEFAULT ''::character varying NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS status VARCHAR(10) DEFAULT 'Draft'::character varying NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS created_by INTEGER;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE inspo_photos ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS looks (
  id TEXT NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  shape TEXT,
  finish TEXT,
  style TEXT,
  colors TEXT[],
  occ TEXT,
  svc TEXT NOT NULL,
  artist TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL
);

ALTER TABLE looks ADD COLUMN IF NOT EXISTS id TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS kind TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS shape TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS finish TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS style TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS colors TEXT[];
ALTER TABLE looks ADD COLUMN IF NOT EXISTS occ TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS svc TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS artist TEXT;
ALTER TABLE looks ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0 NOT NULL;

CREATE TABLE IF NOT EXISTS payments (
  id BIGINT DEFAULT nextval('payments_id_seq1'::regclass) NOT NULL,
  customer_id BIGINT,
  booking_id BIGINT,
  source TEXT DEFAULT 'booking'::text NOT NULL,
  description TEXT DEFAULT ''::text NOT NULL,
  method TEXT DEFAULT 'cash'::text NOT NULL,
  provider TEXT DEFAULT 'manual'::text NOT NULL,
  amount NUMERIC NOT NULL,
  status TEXT DEFAULT 'pending'::text NOT NULL,
  paid_at TIMESTAMPTZ,
  created_by BIGINT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE payments ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('payments_id_seq1'::regclass) NOT NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS customer_id BIGINT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS booking_id BIGINT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'booking'::text NOT NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS description TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS method TEXT DEFAULT 'cash'::text NOT NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'manual'::text NOT NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS amount NUMERIC;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending'::text NOT NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS created_by BIGINT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER DEFAULT nextval('reviews_id_seq'::regclass) NOT NULL,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  service TEXT DEFAULT ''::text NOT NULL,
  status TEXT DEFAULT 'published'::text NOT NULL,
  featured BOOLEAN DEFAULT false NOT NULL,
  reply TEXT,
  reply_at TIMESTAMPTZ,
  flag_reason TEXT DEFAULT ''::text NOT NULL,
  images TEXT[] DEFAULT '{}'::text[] NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('reviews_id_seq'::regclass) NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS rating INTEGER;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS comment TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS service TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published'::text NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS reply TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS reply_at TIMESTAMPTZ;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS flag_reason TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS service_addons (
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  duration_minutes INTEGER DEFAULT 0 NOT NULL,
  price NUMERIC DEFAULT 0 NOT NULL,
  active BOOLEAN DEFAULT true NOT NULL,
  applies_to TEXT[] DEFAULT '{}'::text[] NOT NULL
);

ALTER TABLE service_addons ADD COLUMN IF NOT EXISTS id TEXT;
ALTER TABLE service_addons ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE service_addons ADD COLUMN IF NOT EXISTS duration_minutes INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE service_addons ADD COLUMN IF NOT EXISTS price NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE service_addons ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE service_addons ADD COLUMN IF NOT EXISTS applies_to TEXT[] DEFAULT '{}'::text[] NOT NULL;

CREATE TABLE IF NOT EXISTS service_categories (
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  icon TEXT DEFAULT '💅'::text NOT NULL,
  description TEXT DEFAULT ''::text NOT NULL,
  visible BOOLEAN DEFAULT true NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL
);

ALTER TABLE service_categories ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE service_categories ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE service_categories ADD COLUMN IF NOT EXISTS icon TEXT DEFAULT '💅'::text NOT NULL;
ALTER TABLE service_categories ADD COLUMN IF NOT EXISTS description TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE service_categories ADD COLUMN IF NOT EXISTS visible BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE service_categories ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0 NOT NULL;

CREATE TABLE IF NOT EXISTS services (
  id BIGINT DEFAULT nextval('services_id_seq'::regclass) NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT DEFAULT ''::text NOT NULL,
  duration_minutes INTEGER NOT NULL,
  price NUMERIC DEFAULT 0 NOT NULL,
  active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  note TEXT DEFAULT ''::text NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL,
  deposit NUMERIC DEFAULT 0 NOT NULL,
  price_from BOOLEAN DEFAULT false NOT NULL,
  online BOOLEAN DEFAULT true NOT NULL
);

ALTER TABLE services ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('services_id_seq'::regclass) NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE services ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE services ADD COLUMN IF NOT EXISTS category TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;
ALTER TABLE services ADD COLUMN IF NOT EXISTS price NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS note TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS deposit NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS price_from BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE services ADD COLUMN IF NOT EXISTS online BOOLEAN DEFAULT true NOT NULL;

CREATE TABLE IF NOT EXISTS shop_categories (
  id INTEGER DEFAULT nextval('shop_categories_id_seq'::regclass) NOT NULL,
  name VARCHAR(100) NOT NULL,
  icon VARCHAR(16) DEFAULT '🛍️'::character varying NOT NULL,
  attrs TEXT[] DEFAULT '{}'::text[] NOT NULL,
  visible BOOLEAN DEFAULT true NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE shop_categories ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('shop_categories_id_seq'::regclass) NOT NULL;
ALTER TABLE shop_categories ADD COLUMN IF NOT EXISTS name VARCHAR(100);
ALTER TABLE shop_categories ADD COLUMN IF NOT EXISTS icon VARCHAR(16) DEFAULT '🛍️'::character varying NOT NULL;
ALTER TABLE shop_categories ADD COLUMN IF NOT EXISTS attrs TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE shop_categories ADD COLUMN IF NOT EXISTS visible BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE shop_categories ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE shop_categories ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE shop_categories ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS shop_order_items (
  id INTEGER DEFAULT nextval('shop_order_items_id_seq'::regclass) NOT NULL,
  order_id INTEGER NOT NULL,
  product_id INTEGER,
  variant_id INTEGER,
  name VARCHAR(220) NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price NUMERIC NOT NULL
);

ALTER TABLE shop_order_items ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('shop_order_items_id_seq'::regclass) NOT NULL;
ALTER TABLE shop_order_items ADD COLUMN IF NOT EXISTS order_id INTEGER;
ALTER TABLE shop_order_items ADD COLUMN IF NOT EXISTS product_id INTEGER;
ALTER TABLE shop_order_items ADD COLUMN IF NOT EXISTS variant_id INTEGER;
ALTER TABLE shop_order_items ADD COLUMN IF NOT EXISTS name VARCHAR(220);
ALTER TABLE shop_order_items ADD COLUMN IF NOT EXISTS quantity INTEGER;
ALTER TABLE shop_order_items ADD COLUMN IF NOT EXISTS unit_price NUMERIC;

CREATE TABLE IF NOT EXISTS shop_orders (
  id INTEGER DEFAULT nextval('shop_orders_id_seq'::regclass) NOT NULL,
  order_number VARCHAR(20) NOT NULL,
  user_id INTEGER,
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(20) DEFAULT ''::character varying NOT NULL,
  customer_email VARCHAR(255) DEFAULT ''::character varying NOT NULL,
  delivery VARCHAR(20) DEFAULT 'Delivery'::character varying NOT NULL,
  address TEXT DEFAULT ''::text NOT NULL,
  status VARCHAR(10) DEFAULT 'Pending'::character varying NOT NULL,
  shipping_fee NUMERIC DEFAULT 0 NOT NULL,
  total NUMERIC DEFAULT 0 NOT NULL,
  note TEXT DEFAULT ''::text NOT NULL,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('shop_orders_id_seq'::regclass) NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS order_number VARCHAR(20);
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS user_id INTEGER;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS customer_name VARCHAR(100);
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(20) DEFAULT ''::character varying NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS customer_email VARCHAR(255) DEFAULT ''::character varying NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS delivery VARCHAR(20) DEFAULT 'Delivery'::character varying NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS address TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS status VARCHAR(10) DEFAULT 'Pending'::character varying NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS shipping_fee NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS total NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS note TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS shop_products (
  id INTEGER DEFAULT nextval('shop_products_id_seq'::regclass) NOT NULL,
  category_id INTEGER NOT NULL,
  name VARCHAR(150) NOT NULL,
  brand VARCHAR(100) DEFAULT ''::character varying NOT NULL,
  description TEXT DEFAULT ''::text NOT NULL,
  sku VARCHAR(60),
  price NUMERIC DEFAULT 0 NOT NULL,
  compare_at NUMERIC DEFAULT 0 NOT NULL,
  cost NUMERIC DEFAULT 0 NOT NULL,
  stock INTEGER DEFAULT 0 NOT NULL,
  reorder_at INTEGER DEFAULT 5 NOT NULL,
  supplier VARCHAR(100) DEFAULT ''::character varying NOT NULL,
  option_name VARCHAR(40) DEFAULT 'Shade'::character varying NOT NULL,
  attrs JSONB DEFAULT '{}'::jsonb NOT NULL,
  tags TEXT[] DEFAULT '{}'::text[] NOT NULL,
  images TEXT[] DEFAULT '{}'::text[] NOT NULL,
  status VARCHAR(10) DEFAULT 'Draft'::character varying NOT NULL,
  featured BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('shop_products_id_seq'::regclass) NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS category_id INTEGER;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS name VARCHAR(150);
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS brand VARCHAR(100) DEFAULT ''::character varying NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS description TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS sku VARCHAR(60);
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS price NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS compare_at NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS cost NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS stock INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS reorder_at INTEGER DEFAULT 5 NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS supplier VARCHAR(100) DEFAULT ''::character varying NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS option_name VARCHAR(40) DEFAULT 'Shade'::character varying NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS attrs JSONB DEFAULT '{}'::jsonb NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS status VARCHAR(10) DEFAULT 'Draft'::character varying NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS shop_stock_log (
  id INTEGER DEFAULT nextval('shop_stock_log_id_seq'::regclass) NOT NULL,
  product_id INTEGER,
  variant_id INTEGER,
  label VARCHAR(220) NOT NULL,
  delta INTEGER NOT NULL,
  stock_after INTEGER NOT NULL,
  reason VARCHAR(60) NOT NULL,
  note VARCHAR(200) DEFAULT ''::character varying NOT NULL,
  created_by INTEGER,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('shop_stock_log_id_seq'::regclass) NOT NULL;
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS product_id INTEGER;
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS variant_id INTEGER;
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS label VARCHAR(220);
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS delta INTEGER;
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS stock_after INTEGER;
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS reason VARCHAR(60);
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS note VARCHAR(200) DEFAULT ''::character varying NOT NULL;
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS created_by INTEGER;
ALTER TABLE shop_stock_log ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS shop_variants (
  id INTEGER DEFAULT nextval('shop_variants_id_seq'::regclass) NOT NULL,
  product_id INTEGER NOT NULL,
  label VARCHAR(60) NOT NULL,
  sku VARCHAR(60),
  price NUMERIC DEFAULT 0 NOT NULL,
  stock INTEGER DEFAULT 0 NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL
);

ALTER TABLE shop_variants ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('shop_variants_id_seq'::regclass) NOT NULL;
ALTER TABLE shop_variants ADD COLUMN IF NOT EXISTS product_id INTEGER;
ALTER TABLE shop_variants ADD COLUMN IF NOT EXISTS label VARCHAR(60);
ALTER TABLE shop_variants ADD COLUMN IF NOT EXISTS sku VARCHAR(60);
ALTER TABLE shop_variants ADD COLUMN IF NOT EXISTS price NUMERIC DEFAULT 0 NOT NULL;
ALTER TABLE shop_variants ADD COLUMN IF NOT EXISTS stock INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE shop_variants ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0 NOT NULL;

CREATE TABLE IF NOT EXISTS staff (
  id BIGINT DEFAULT nextval('staff_id_seq'::regclass) NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT DEFAULT ''::text NOT NULL,
  active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  bio TEXT DEFAULT ''::text NOT NULL,
  cats TEXT[] DEFAULT '{}'::text[] NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL,
  image TEXT DEFAULT ''::text NOT NULL,
  years INTEGER DEFAULT 0 NOT NULL,
  specialties TEXT[] DEFAULT '{}'::text[] NOT NULL,
  languages TEXT[] DEFAULT '{English}'::text[] NOT NULL,
  days TEXT DEFAULT 'Mon to Sat'::text NOT NULL,
  starting_price NUMERIC DEFAULT 0 NOT NULL
);

ALTER TABLE staff ADD COLUMN IF NOT EXISTS id BIGINT DEFAULT nextval('staff_id_seq'::regclass) NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS role TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS cats TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS image TEXT DEFAULT ''::text NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS years INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS specialties TEXT[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS languages TEXT[] DEFAULT '{English}'::text[] NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS days TEXT DEFAULT 'Mon to Sat'::text NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS starting_price NUMERIC DEFAULT 0 NOT NULL;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER DEFAULT nextval('users_id_seq'::regclass) NOT NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  password_hash TEXT NOT NULL,
  role VARCHAR(10) DEFAULT 'customer'::character varying NOT NULL,
  is_active BOOLEAN DEFAULT true NOT NULL,
  locked_until TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  failed_attempts INTEGER DEFAULT 0 NOT NULL,
  password_changed_at TIMESTAMPTZ
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS id INTEGER DEFAULT nextval('users_id_seq'::regclass) NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(10) DEFAULT 'customer'::character varying NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_attempts INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'artists_pkey') THEN
    ALTER TABLE artists ADD CONSTRAINT artists_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'looks_artist_fkey') THEN
    ALTER TABLE looks ADD CONSTRAINT looks_artist_fkey FOREIGN KEY (artist) REFERENCES artists(id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'looks_kind_check') THEN
    ALTER TABLE looks ADD CONSTRAINT looks_kind_check CHECK ((kind = ANY (ARRAY['nails'::text, 'lashes'::text, 'makeup'::text])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'looks_pkey') THEN
    ALTER TABLE looks ADD CONSTRAINT looks_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_email_key') THEN
    ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_pkey') THEN
    ALTER TABLE users ADD CONSTRAINT users_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (((role)::text = ANY ((ARRAY['admin'::character varying, 'staff'::character varying, 'customer'::character varying])::text[])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_messages_pkey') THEN
    ALTER TABLE contact_messages ADD CONSTRAINT contact_messages_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customer_notes_pkey') THEN
    ALTER TABLE customer_notes ADD CONSTRAINT customer_notes_pkey PRIMARY KEY (key);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_categories_pkey') THEN
    ALTER TABLE shop_categories ADD CONSTRAINT shop_categories_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_category_id_fkey') THEN
    ALTER TABLE shop_products ADD CONSTRAINT shop_products_category_id_fkey FOREIGN KEY (category_id) REFERENCES shop_categories(id) ON DELETE RESTRICT;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_compare_at_check') THEN
    ALTER TABLE shop_products ADD CONSTRAINT shop_products_compare_at_check CHECK ((compare_at >= (0)::numeric));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_cost_check') THEN
    ALTER TABLE shop_products ADD CONSTRAINT shop_products_cost_check CHECK ((cost >= (0)::numeric));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_pkey') THEN
    ALTER TABLE shop_products ADD CONSTRAINT shop_products_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_price_check') THEN
    ALTER TABLE shop_products ADD CONSTRAINT shop_products_price_check CHECK ((price >= (0)::numeric));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_reorder_at_check') THEN
    ALTER TABLE shop_products ADD CONSTRAINT shop_products_reorder_at_check CHECK ((reorder_at >= 0));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_status_check') THEN
    ALTER TABLE shop_products ADD CONSTRAINT shop_products_status_check CHECK (((status)::text = ANY ((ARRAY['Active'::character varying, 'Draft'::character varying, 'Archived'::character varying])::text[])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_stock_check') THEN
    ALTER TABLE shop_products ADD CONSTRAINT shop_products_stock_check CHECK ((stock >= 0));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_variants_pkey') THEN
    ALTER TABLE shop_variants ADD CONSTRAINT shop_variants_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_variants_price_check') THEN
    ALTER TABLE shop_variants ADD CONSTRAINT shop_variants_price_check CHECK ((price >= (0)::numeric));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_variants_product_id_fkey') THEN
    ALTER TABLE shop_variants ADD CONSTRAINT shop_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES shop_products(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_variants_stock_check') THEN
    ALTER TABLE shop_variants ADD CONSTRAINT shop_variants_stock_check CHECK ((stock >= 0));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_orders_delivery_check') THEN
    ALTER TABLE shop_orders ADD CONSTRAINT shop_orders_delivery_check CHECK (((delivery)::text = ANY ((ARRAY['Delivery'::character varying, 'Collect in salon'::character varying])::text[])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_orders_order_number_key') THEN
    ALTER TABLE shop_orders ADD CONSTRAINT shop_orders_order_number_key UNIQUE (order_number);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_orders_pkey') THEN
    ALTER TABLE shop_orders ADD CONSTRAINT shop_orders_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_orders_shipping_fee_check') THEN
    ALTER TABLE shop_orders ADD CONSTRAINT shop_orders_shipping_fee_check CHECK ((shipping_fee >= (0)::numeric));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_orders_status_check') THEN
    ALTER TABLE shop_orders ADD CONSTRAINT shop_orders_status_check CHECK (((status)::text = ANY ((ARRAY['Pending'::character varying, 'Packed'::character varying, 'Shipped'::character varying, 'Delivered'::character varying, 'Cancelled'::character varying])::text[])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_order_items_order_id_fkey') THEN
    ALTER TABLE shop_order_items ADD CONSTRAINT shop_order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES shop_orders(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_order_items_pkey') THEN
    ALTER TABLE shop_order_items ADD CONSTRAINT shop_order_items_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_order_items_product_id_fkey') THEN
    ALTER TABLE shop_order_items ADD CONSTRAINT shop_order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES shop_products(id) ON DELETE RESTRICT;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_order_items_quantity_check') THEN
    ALTER TABLE shop_order_items ADD CONSTRAINT shop_order_items_quantity_check CHECK ((quantity > 0));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_order_items_unit_price_check') THEN
    ALTER TABLE shop_order_items ADD CONSTRAINT shop_order_items_unit_price_check CHECK ((unit_price >= (0)::numeric));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_order_items_variant_id_fkey') THEN
    ALTER TABLE shop_order_items ADD CONSTRAINT shop_order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES shop_variants(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_stock_log_pkey') THEN
    ALTER TABLE shop_stock_log ADD CONSTRAINT shop_stock_log_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_stock_log_product_id_fkey') THEN
    ALTER TABLE shop_stock_log ADD CONSTRAINT shop_stock_log_product_id_fkey FOREIGN KEY (product_id) REFERENCES shop_products(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_stock_log_variant_id_fkey') THEN
    ALTER TABLE shop_stock_log ADD CONSTRAINT shop_stock_log_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES shop_variants(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inspo_photos_pkey') THEN
    ALTER TABLE inspo_photos ADD CONSTRAINT inspo_photos_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inspo_photos_status_check') THEN
    ALTER TABLE inspo_photos ADD CONSTRAINT inspo_photos_status_check CHECK (((status)::text = ANY ((ARRAY['Published'::character varying, 'Draft'::character varying])::text[])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'business_profile_id_check') THEN
    ALTER TABLE business_profile ADD CONSTRAINT business_profile_id_check CHECK ((id = 1));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'business_profile_pkey') THEN
    ALTER TABLE business_profile ADD CONSTRAINT business_profile_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_code_key') THEN
    ALTER TABLE staff ADD CONSTRAINT staff_code_key UNIQUE (code);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_pkey') THEN
    ALTER TABLE staff ADD CONSTRAINT staff_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'services_duration_minutes_check') THEN
    ALTER TABLE services ADD CONSTRAINT services_duration_minutes_check CHECK ((duration_minutes > 0));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'services_pkey1') THEN
    ALTER TABLE services ADD CONSTRAINT services_pkey1 PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'services_price_check') THEN
    ALTER TABLE services ADD CONSTRAINT services_price_check CHECK ((price >= (0)::numeric));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'services_slug_key') THEN
    ALTER TABLE services ADD CONSTRAINT services_slug_key UNIQUE (slug);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_settings_deposit_type_check') THEN
    ALTER TABLE booking_settings ADD CONSTRAINT booking_settings_deposit_type_check CHECK ((deposit_type = ANY (ARRAY['percent'::text, 'fixed'::text])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_settings_id_check') THEN
    ALTER TABLE booking_settings ADD CONSTRAINT booking_settings_id_check CHECK ((id = 1));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_settings_pkey') THEN
    ALTER TABLE booking_settings ADD CONSTRAINT booking_settings_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customers_pkey') THEN
    ALTER TABLE customers ADD CONSTRAINT customers_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customers_preferred_staff_id_fkey') THEN
    ALTER TABLE customers ADD CONSTRAINT customers_preferred_staff_id_fkey FOREIGN KEY (preferred_staff_id) REFERENCES staff(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customers_status_check') THEN
    ALTER TABLE customers ADD CONSTRAINT customers_status_check CHECK ((status = ANY (ARRAY['active'::text, 'archived'::text])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_check') THEN
    ALTER TABLE bookings ADD CONSTRAINT bookings_check CHECK ((ends_at >= starts_at));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_customer_id_fkey') THEN
    ALTER TABLE bookings ADD CONSTRAINT bookings_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_legacy_ref_key') THEN
    ALTER TABLE bookings ADD CONSTRAINT bookings_legacy_ref_key UNIQUE (legacy_ref);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_no_overlap') THEN
    ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap EXCLUDE USING gist (staff_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE ((time_known AND (status = ANY (ARRAY['pending'::text, 'confirmed'::text]))));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_pkey2') THEN
    ALTER TABLE bookings ADD CONSTRAINT bookings_pkey2 PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_staff_id_fkey') THEN
    ALTER TABLE bookings ADD CONSTRAINT bookings_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES staff(id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_status_check2') THEN
    ALTER TABLE bookings ADD CONSTRAINT bookings_status_check2 CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'completed'::text, 'cancelled'::text, 'no_show'::text, 'expired'::text])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_services_booking_id_fkey') THEN
    ALTER TABLE booking_services ADD CONSTRAINT booking_services_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_services_pkey') THEN
    ALTER TABLE booking_services ADD CONSTRAINT booking_services_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_services_service_id_fkey') THEN
    ALTER TABLE booking_services ADD CONSTRAINT booking_services_service_id_fkey FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deposits_booking_id_fkey') THEN
    ALTER TABLE deposits ADD CONSTRAINT deposits_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deposits_pkey') THEN
    ALTER TABLE deposits ADD CONSTRAINT deposits_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deposits_status_check') THEN
    ALTER TABLE deposits ADD CONSTRAINT deposits_status_check CHECK ((status = ANY (ARRAY['requested'::text, 'paid'::text, 'forfeited'::text, 'refunded'::text])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_amount_check') THEN
    ALTER TABLE payments ADD CONSTRAINT payments_amount_check CHECK ((amount >= (0)::numeric));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_booking_id_fkey') THEN
    ALTER TABLE payments ADD CONSTRAINT payments_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_customer_id_fkey') THEN
    ALTER TABLE payments ADD CONSTRAINT payments_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_pkey1') THEN
    ALTER TABLE payments ADD CONSTRAINT payments_pkey1 PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_status_check1') THEN
    ALTER TABLE payments ADD CONSTRAINT payments_status_check1 CHECK ((status = ANY (ARRAY['pending'::text, 'paid'::text, 'failed'::text, 'refunded'::text])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_events_booking_id_fkey') THEN
    ALTER TABLE booking_events ADD CONSTRAINT booking_events_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_events_pkey') THEN
    ALTER TABLE booking_events ADD CONSTRAINT booking_events_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'enquiries_customer_id_fkey') THEN
    ALTER TABLE enquiries ADD CONSTRAINT enquiries_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'enquiries_interest_service_id_fkey') THEN
    ALTER TABLE enquiries ADD CONSTRAINT enquiries_interest_service_id_fkey FOREIGN KEY (interest_service_id) REFERENCES services(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'enquiries_pkey') THEN
    ALTER TABLE enquiries ADD CONSTRAINT enquiries_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'enquiries_status_check') THEN
    ALTER TABLE enquiries ADD CONSTRAINT enquiries_status_check CHECK ((status = ANY (ARRAY['New'::text, 'Replied'::text, 'Booked'::text, 'Closed'::text])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'followup_dismissals_pkey') THEN
    ALTER TABLE followup_dismissals ADD CONSTRAINT followup_dismissals_pkey PRIMARY KEY (key);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_services_pkey') THEN
    ALTER TABLE bk_services ADD CONSTRAINT bk_services_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artists_pkey') THEN
    ALTER TABLE bk_artists ADD CONSTRAINT bk_artists_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_expertise_artist_id_fkey') THEN
    ALTER TABLE bk_artist_expertise ADD CONSTRAINT bk_artist_expertise_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES bk_artists(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_expertise_pkey') THEN
    ALTER TABLE bk_artist_expertise ADD CONSTRAINT bk_artist_expertise_pkey PRIMARY KEY (artist_id, service_id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_expertise_service_id_fkey') THEN
    ALTER TABLE bk_artist_expertise ADD CONSTRAINT bk_artist_expertise_service_id_fkey FOREIGN KEY (service_id) REFERENCES bk_services(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_hours_artist_id_fkey') THEN
    ALTER TABLE bk_artist_hours ADD CONSTRAINT bk_artist_hours_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES bk_artists(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_hours_dow_check') THEN
    ALTER TABLE bk_artist_hours ADD CONSTRAINT bk_artist_hours_dow_check CHECK (((dow >= 0) AND (dow <= 6)));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_hours_pkey') THEN
    ALTER TABLE bk_artist_hours ADD CONSTRAINT bk_artist_hours_pkey PRIMARY KEY (artist_id, dow);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_leaves_artist_id_fkey') THEN
    ALTER TABLE bk_artist_leaves ADD CONSTRAINT bk_artist_leaves_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES bk_artists(id) ON DELETE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_leaves_pkey') THEN
    ALTER TABLE bk_artist_leaves ADD CONSTRAINT bk_artist_leaves_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_artist_leaves_status_check') THEN
    ALTER TABLE bk_artist_leaves ADD CONSTRAINT bk_artist_leaves_status_check CHECK (((status)::text = ANY ((ARRAY['Pending'::character varying, 'Approved'::character varying, 'Rejected'::character varying])::text[])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_bookings_artist_id_fkey') THEN
    ALTER TABLE bk_bookings ADD CONSTRAINT bk_bookings_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES bk_artists(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_bookings_pkey') THEN
    ALTER TABLE bk_bookings ADD CONSTRAINT bk_bookings_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_bookings_service_id_fkey') THEN
    ALTER TABLE bk_bookings ADD CONSTRAINT bk_bookings_service_id_fkey FOREIGN KEY (service_id) REFERENCES bk_services(id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_bookings_status_check') THEN
    ALTER TABLE bk_bookings ADD CONSTRAINT bk_bookings_status_check CHECK (((status)::text = ANY ((ARRAY['Pending'::character varying, 'Confirmed'::character varying, 'Arrived'::character varying, 'Completed'::character varying, 'Cancelled'::character varying, 'No-show'::character varying])::text[])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_waitlist_artist_id_fkey') THEN
    ALTER TABLE bk_waitlist ADD CONSTRAINT bk_waitlist_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES bk_artists(id) ON DELETE SET NULL;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_waitlist_pkey') THEN
    ALTER TABLE bk_waitlist ADD CONSTRAINT bk_waitlist_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_waitlist_service_id_fkey') THEN
    ALTER TABLE bk_waitlist ADD CONSTRAINT bk_waitlist_service_id_fkey FOREIGN KEY (service_id) REFERENCES bk_services(id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bk_waitlist_status_check') THEN
    ALTER TABLE bk_waitlist ADD CONSTRAINT bk_waitlist_status_check CHECK (((status)::text = ANY ((ARRAY['Waiting'::character varying, 'Offered'::character varying, 'Booked'::character varying])::text[])));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_categories_pkey') THEN
    ALTER TABLE service_categories ADD CONSTRAINT service_categories_pkey PRIMARY KEY (slug);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_addons_pkey') THEN
    ALTER TABLE service_addons ADD CONSTRAINT service_addons_pkey PRIMARY KEY (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_pkey') THEN
    ALTER TABLE reviews ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_rating_check') THEN
    ALTER TABLE reviews ADD CONSTRAINT reviews_rating_check CHECK (rating BETWEEN 1 AND 5);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_status_check') THEN
    ALTER TABLE reviews ADD CONSTRAINT reviews_status_check CHECK (status IN ('pending', 'published', 'flagged', 'rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS bk_idx_leave_artist ON public.bk_artist_leaves USING btree (artist_id, date_from, date_to);
CREATE INDEX IF NOT EXISTS bk_idx_booking_artist_day ON public.bk_bookings USING btree (artist_id, booking_date);
CREATE INDEX IF NOT EXISTS bk_idx_booking_day ON public.bk_bookings USING btree (booking_date, start_time);
CREATE INDEX IF NOT EXISTS bk_idx_booking_status ON public.bk_bookings USING btree (status);
CREATE INDEX IF NOT EXISTS bk_idx_wait_status ON public.bk_waitlist USING btree (status, service_id);
CREATE INDEX IF NOT EXISTS booking_events_booking_idx ON public.booking_events USING btree (booking_id);
CREATE INDEX IF NOT EXISTS booking_services_booking_idx ON public.booking_services USING btree (booking_id);
CREATE INDEX IF NOT EXISTS bookings_customer_idx ON public.bookings USING btree (customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS bookings_legacy_ref_key ON public.bookings USING btree (legacy_ref);
CREATE INDEX IF NOT EXISTS bookings_no_overlap ON public.bookings USING gist (staff_id, tstzrange(starts_at, ends_at)) WHERE (time_known AND (status = ANY (ARRAY['pending'::text, 'confirmed'::text])));
CREATE INDEX IF NOT EXISTS bookings_staff_starts_idx ON public.bookings USING btree (staff_id, starts_at);
CREATE INDEX IF NOT EXISTS bookings_status_idx ON public.bookings USING btree (status);
CREATE UNIQUE INDEX IF NOT EXISTS salon_bookings_ref_key ON public.bookings USING btree (ref) WHERE (ref IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS customers_email_key ON public.customers USING btree (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS customers_phone_key ON public.customers USING btree (phone_e164);
CREATE INDEX IF NOT EXISTS deposits_booking_idx ON public.deposits USING btree (booking_id);
CREATE INDEX IF NOT EXISTS enquiries_customer_idx ON public.enquiries USING btree (customer_id);
CREATE INDEX IF NOT EXISTS enquiries_status_idx ON public.enquiries USING btree (status);
CREATE INDEX IF NOT EXISTS inspo_photos_order_idx ON public.inspo_photos USING btree (sort_order, id);
CREATE INDEX IF NOT EXISTS inspo_photos_status_idx ON public.inspo_photos USING btree (status);
CREATE INDEX IF NOT EXISTS looks_order_idx ON public.looks USING btree (sort_order, id);
CREATE INDEX IF NOT EXISTS payments_booking_idx ON public.payments USING btree (booking_id);
CREATE INDEX IF NOT EXISTS payments_customer_idx ON public.payments USING btree (customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS services_slug_key ON public.services USING btree (slug);
CREATE UNIQUE INDEX IF NOT EXISTS shop_categories_name_key ON public.shop_categories USING btree (lower((name)::text));
CREATE INDEX IF NOT EXISTS shop_order_items_order_idx ON public.shop_order_items USING btree (order_id);
CREATE INDEX IF NOT EXISTS shop_order_items_product_idx ON public.shop_order_items USING btree (product_id);
CREATE INDEX IF NOT EXISTS shop_orders_created_idx ON public.shop_orders USING btree (created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS shop_orders_order_number_key ON public.shop_orders USING btree (order_number);
CREATE INDEX IF NOT EXISTS shop_orders_status_idx ON public.shop_orders USING btree (status);
CREATE INDEX IF NOT EXISTS shop_products_category_idx ON public.shop_products USING btree (category_id);
CREATE UNIQUE INDEX IF NOT EXISTS shop_products_sku_key ON public.shop_products USING btree (lower((sku)::text)) WHERE (sku IS NOT NULL);
CREATE INDEX IF NOT EXISTS shop_products_status_idx ON public.shop_products USING btree (status);
CREATE INDEX IF NOT EXISTS shop_stock_log_created_idx ON public.shop_stock_log USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS shop_variants_product_idx ON public.shop_variants USING btree (product_id);
CREATE UNIQUE INDEX IF NOT EXISTS shop_variants_sku_key ON public.shop_variants USING btree (lower((sku)::text)) WHERE (sku IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS staff_code_key ON public.staff USING btree (code);
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users USING btree (role);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON public.users USING btree (email);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON public.users USING btree (lower((email)::text));

DROP TRIGGER IF EXISTS customers_updated ON customers;
CREATE TRIGGER customers_updated BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS bookings_updated ON bookings;
CREATE TRIGGER bookings_updated BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS bk_trg_bookings_updated ON bk_bookings;
CREATE TRIGGER bk_trg_bookings_updated BEFORE UPDATE ON bk_bookings FOR EACH ROW EXECUTE FUNCTION bk_set_updated_at();

-- Gift cards, memberships and FAQs used by the public More pages.
CREATE TABLE IF NOT EXISTS gift_cards (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  amount NUMERIC NOT NULL,
  balance NUMERIC NOT NULL,
  buyer_name TEXT,
  buyer_email TEXT,
  buyer_phone TEXT,
  recipient_name TEXT,
  recipient_email TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_ref TEXT,
  paid_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS gift_card_transactions (
  id SERIAL PRIMARY KEY,
  gift_card_id INTEGER NOT NULL REFERENCES gift_cards(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  balance_after NUMERIC NOT NULL DEFAULT 0,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS membership_plans (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  price NUMERIC NOT NULL DEFAULT 0,
  perks TEXT[] NOT NULL DEFAULT '{}',
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS memberships (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES membership_plans(id),
  customer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  started_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  next_billing_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS memberships_open_email_key
  ON memberships (LOWER(email)) WHERE status IN ('pending', 'active');
CREATE TABLE IF NOT EXISTS faqs (
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS story_highlights (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS studio_info (
  id INTEGER PRIMARY KEY,
  hours TEXT,
  phone TEXT,
  address TEXT,
  map_embed_url TEXT,
  map_link TEXT
);

INSERT INTO business_profile (id, name, timezone)
VALUES (1, 'Lumière Nail Spa', 'Africa/Nairobi')
ON CONFLICT (id) DO NOTHING;

INSERT INTO booking_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO studio_info (id, hours, phone, address)
VALUES (1, 'Monday to Saturday, 9:00 am to 6:00 pm. Closed Sundays.', '+254 700 000 000', 'Nairobi, Kenya')
ON CONFLICT (id) DO NOTHING;

INSERT INTO service_categories (slug, title, icon, description, visible, sort_order) VALUES
  ('nails', 'Nails', '💅', 'Manicures, pedicures and extensions', TRUE, 0),
  ('lashes', 'Lashes', '✨', 'Classic, hybrid and lash lifts', TRUE, 1),
  ('makeup', 'Makeup', '💄', 'Soft glam and bridal makeup', TRUE, 2),
  ('brows', 'Brows', '🪞', 'Shape, tint and brow care', TRUE, 3)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO shop_categories (name, icon, attrs, visible, sort_order)
SELECT v.name, v.icon, v.attrs, TRUE, v.sort_order
  FROM (VALUES
    ('Nail products', '💅', ARRAY['Finish','Size']::text[], 1),
    ('Acrylics', '💎', ARRAY['Type','Size']::text[], 2),
    ('Nail tools', '✂️', ARRAY['Material']::text[], 3),
    ('Hair products', '🧴', ARRAY['Hair type','Size']::text[], 4),
    ('Wigs', '👩‍🦰', ARRAY['Hair type','Length','Lace type','Colour']::text[], 5),
    ('Lashes & brows', '👁️', ARRAY['Style']::text[], 6),
    ('Skincare & hand care', '🧼', ARRAY['Size','Skin type']::text[], 7),
    ('Accessories & gifts', '🎁', ARRAY[]::text[], 8)
  ) AS v(name, icon, attrs, sort_order)
 WHERE NOT EXISTS (
   SELECT 1 FROM shop_categories c WHERE LOWER(c.name) = LOWER(v.name)
 );

COMMIT;

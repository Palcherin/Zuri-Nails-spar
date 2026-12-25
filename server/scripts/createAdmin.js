/*
  Creates the first admin account (or promotes an existing account to admin).
  Run it once on the server, from the backend folder:

    read -s -p "Password: " PW; echo
    ADMIN_PASSWORD="$PW" node scripts/createAdmin.js "Your Name" you@example.com

  The password is read from ADMIN_PASSWORD so it never ends up in your shell history.
*/
try { await import("dotenv/config"); } catch { /* dotenv not installed: use the environment as it is */ }
const { default: bcrypt } = await import("bcryptjs");
const { default: pool } = await import("../config/db.js");

const [name, rawEmail] = process.argv.slice(2);
const password = process.env.ADMIN_PASSWORD;
const email = (rawEmail || "").trim().toLowerCase();

if (!name || !email || !password) {
  console.error('Usage: ADMIN_PASSWORD="..." node scripts/createAdmin.js "Full Name" email@example.com');
  process.exit(1);
}
if (password.length < 8 || Buffer.byteLength(password) > 72) {
  console.error("The password must be 8 to 72 characters.");
  process.exit(1);
}

try {
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1,$2,$3,'admin')
     ON CONFLICT (email) DO UPDATE
       SET role = 'admin', is_active = TRUE, password_hash = EXCLUDED.password_hash,
           password_changed_at = now(), failed_attempts = 0, locked_until = NULL
     RETURNING id, email, role`,
    [name.trim(), email, hash]
  );
  console.log(`Admin ready: ${rows[0].email} (id ${rows[0].id})`);
} catch (err) {
  console.error("Could not create the admin:", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
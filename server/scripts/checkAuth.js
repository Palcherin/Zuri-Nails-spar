/**
 * server/scripts/checkAuth.js
 *
 * Finds out why a login token is refused with "Account not found or disabled".
 * It repeats what middlewares/Auth.js does, one step at a time, and says which step fails.
 *
 *   From the server folder:
 *     node scripts/checkAuth.js <paste the token here>
 *     node scripts/checkAuth.js --id 4            (skip the token, just check user 4)
 *
 * It reads your .env (if dotenv is installed) and uses the same database file(s) your server uses:
 * config/db.js (what Auth.js uses) and db/db.js (what the booking model uses), when they exist.
 * Safe to run: it only reads, and it never prints the token's signature or any password hash.
 */
import jwt from "jsonwebtoken";

await import("dotenv/config").catch(() => {}); // fine if dotenv is not installed (then env vars must already be set)

const args = process.argv.slice(2);
const say = (ok, text) => console.log(`${ok === true ? "  OK    " : ok === false ? "  FAIL  " : "        "}${text}`);

let userId = null;
const idFlag = args.indexOf("--id");
if (idFlag !== -1) userId = Number(args[idFlag + 1]);

/* ---- 1. the token ---- */
const token = args.find((a) => a.split(".").length === 3);
console.log("\n1. The token");
if (token) {
  const claims = jwt.decode(token) || {};
  say(null, `claims: ${JSON.stringify({ id: claims.id, sub: claims.sub, role: claims.role, iat: claims.iat && new Date(claims.iat * 1000).toISOString(), exp: claims.exp && new Date(claims.exp * 1000).toISOString() })}`);
  if (!process.env.JWT_SECRET) say(false, "JWT_SECRET is not set in this shell, so the signature cannot be checked here. (Your server may still have it.)");
  else {
    try { jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] }); say(true, "signature is valid and the token has not expired"); }
    catch (e) { say(false, `${e.name}: ${e.message}. Auth.js would answer "${e.name === "TokenExpiredError" ? "Session expired" : "Invalid token"}", not "Account not found".`); }
  }
  userId = Number(claims.id ?? claims.sub);
  say(Number.isInteger(userId) && userId > 0, `Auth.js would look up user id ${userId}`);
} else if (!userId) {
  console.log("Give a token, or --id <number>.\n"); process.exit(1);
} else say(null, `skipped, checking user id ${userId}`);

/* ---- 2. the database lookup, once for every pool file that exists ---- */
const POOLS = ["../config/db.js", "../db/db.js"];
const seen = [];
for (const rel of POOLS) {
  console.log(`\n2. Database lookup using ${rel.replace("../", "")}${rel.includes("config") ? "   <- the one Auth.js uses" : ""}`);
  let pool;
  try { pool = (await import(new URL(rel, import.meta.url))).default; }
  catch (e) { say(null, e.code === "ERR_MODULE_NOT_FOUND" ? "file not found (fine if you only have one)" : `could not load: ${e.message.split("\n")[0]}`); continue; }
  if (!pool?.query) { say(false, "this file's default export is not a pg pool"); continue; }

  try {
    const where = (await pool.query("SELECT current_database() AS db, inet_server_addr()::text AS host, inet_server_port() AS port")).rows[0];
    seen.push({ rel, ...where });
    say(null, `connected to database "${where.db}" (${where.host || "local socket"}:${where.port})`);

    const row = (await pool.query("SELECT id, name, email, role, is_active FROM users WHERE id = $1", [userId])).rows[0];
    if (!row) {
      say(false, `no row in "users" with id ${userId}. That is exactly what Auth.js reports as "Account not found".`);
      const some = (await pool.query("SELECT id, email, role, is_active FROM users ORDER BY id LIMIT 10")).rows;
      say(null, some.length ? `users in this database: ${some.map((u) => `#${u.id} ${u.email} (${u.role}, active=${u.is_active})`).join("; ")}` : "the users table is EMPTY in this database");
      const tables = (await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND (table_name ILIKE '%user%' OR table_name ILIKE '%admin%' OR table_name ILIKE '%staff%' OR table_name ILIKE '%account%') ORDER BY 1")).rows;
      say(null, `tables that could hold accounts: ${tables.map((t) => t.table_name).join(", ") || "none"}`);
    } else {
      say(true, `found user #${row.id} ${row.email} with role "${row.role}"`);
      say(row.is_active === true, `is_active = ${JSON.stringify(row.is_active)}${row.is_active === true ? "" : "  <- Auth.js needs this to be true. NULL and false are both refused as \"disabled\"."}`);
      say(["admin", "staff"].includes(String(row.role).toLowerCase()), `role "${row.role}" ${["admin", "staff"].includes(String(row.role).toLowerCase()) ? "can use the admin API" : "will get 403 on the admin API"}`);
    }
  } catch (e) {
    say(false, e.code === "42P01" ? 'there is no "users" table in this database' : e.code === "42703" ? `a column is missing from "users": ${e.message}` : `query failed: ${e.message}`);
  } finally { await pool.end?.().catch(() => {}); }
}

/* ---- 3. do the pool files agree? ---- */
if (seen.length > 1) {
  console.log("\n3. Do the pool files point at the same database?");
  const same = seen.every((s) => s.db === seen[0].db && s.port === seen[0].port && s.host === seen[0].host);
  say(same, same ? "yes" : `NO: ${seen.map((s) => `${s.rel} -> "${s.db}" on port ${s.port}`).join("  vs  ")}. Login and Auth.js may be reading different databases.`);
}
console.log();
/**
 * prisma.js
 * PUT THIS FILE AT: server/utils/prisma.js
 *
 * The one Prisma client the whole server shares. Import it like this (note the .js, ES modules need it):
 *     import prisma from "../utils/prisma.js";          // from server/controllers or server/services
 *     import prisma from "../../utils/prisma.js";       // from server/controllers/admin
 *
 * WHY A SHARED FILE: every `new PrismaClient()` opens its own pool of database connections. Creating one
 * per file, or one per reload while you develop, runs the database out of connections. This file makes
 * exactly one and reuses it, even when the dev server restarts your code.
 *
 * ONE-TIME SETUP (PowerShell, in the server folder). Skip the steps you have already done:
 *     npm i @prisma/client
 *     npm i -D prisma
 *     npx prisma init                      # creates prisma/schema.prisma and a .env file
 *     # put your connection string in .env:  DATABASE_URL="postgresql://user:password@localhost:5432/nailspa"
 *     # add the models your code uses to prisma/schema.prisma (waitlist, service, ...)
 *     npx prisma migrate dev --name init   # creates the tables and runs "generate" for you
 *     npx prisma generate                  # run this again whenever schema.prisma changes
 *
 * "@prisma/client did not initialize yet" means `npx prisma generate` has not been run (or the schema has no
 * models yet). "Environment variable not found: DATABASE_URL" means .env is missing or in the wrong folder.
 */
import { PrismaClient } from "@prisma/client";

const isProd = process.env.NODE_ENV === "production";

// globalThis survives file reloads in development, so restarts reuse the same client.
const shared = globalThis;
const prisma =
  shared.__nailspaPrisma ??
  new PrismaClient({
    // Development: show warnings and errors. Add "query" to also print every SQL statement.
    log: isProd ? ["error"] : ["warn", "error"],
  });

if (!isProd) shared.__nailspaPrisma = prisma;

/** Close the database connections. Call it when the server shuts down, and at the end of scripts. */
export const disconnect = () => prisma.$disconnect();

export { prisma };
export default prisma;
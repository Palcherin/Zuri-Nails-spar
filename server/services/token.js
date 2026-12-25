import jwt from "jsonwebtoken";

/*
  Environment variables:
    JWT_SECRET       a long random string. Create one with:
                     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
    JWT_EXPIRES_IN   how long a sign-in lasts, default 12h (examples: 30m, 12h, 7d)
*/
const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    const err = new Error("JWT_SECRET is missing or shorter than 32 characters. Set it in your environment.");
    err.code = "NO_SECRET";
    throw err;
  }
  return secret;
};

// The role is in the token so the admin pages can read it. The server still re-checks the user on every request.
export const signToken = (user) =>
  jwt.sign({ role: user.role }, getSecret(), {
    subject: String(user.id),
    expiresIn: process.env.JWT_EXPIRES_IN || "12h",
    algorithm: "HS256",
  });

export const verifyToken = (token) => jwt.verify(token, getSecret(), { algorithms: ["HS256"] });
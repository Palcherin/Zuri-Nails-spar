import nodemailer from "nodemailer";
import { kes, clock, dayLabel } from "../config/catalog.js";

/*
  Admin email notifications.
  Environment variables:
    SMTP_HOST, SMTP_PORT (default 587), SMTP_SECURE ("true" for port 465), SMTP_USER, SMTP_PASS
    MAIL_FROM     e.g. "Lumière Bookings <bookings@yourdomain.com>" (defaults to SMTP_USER)
    ADMIN_EMAIL   who gets the email; separate several addresses with commas
  With Gmail, use smtp.gmail.com, port 587 and an App Password (not your normal password).
  If SMTP_HOST or ADMIN_EMAIL is missing, emails are skipped and a warning is logged.
*/

let transporter;
const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
};

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const whereText = (b) => (b.place === "home" ? `At the client's home: ${b.area}${b.landmark ? " (" + b.landmark + ")" : ""}` : "At the studio");

/**
 * kind "new"  = a booking was just made (still pending, time held, deposit not paid)
 * kind "paid" = the deposit was paid and the time is reserved
 */
export async function sendAdminEmail(b, kind) {
  if (!process.env.SMTP_HOST || !process.env.ADMIN_EMAIL) {
    console.warn("Admin email skipped: set SMTP_HOST and ADMIN_EMAIL to enable it.");
    return { status: "skipped" };
  }

  const paid = kind === "paid";
  const when = `${dayLabel(b.date)}, ${clock(b.start)}`;
  const heading = paid ? "Booking confirmed, deposit paid" : "New booking, awaiting deposit";
  const subject = `[${paid ? "Confirmed" : "New booking"}] ${b.ref} · ${when} · ${b.name}`;

  const rows = [
    ["Reference", b.ref],
    ["Status", paid ? "Confirmed" : "Pending (time held until the deposit is paid)"],
    ["Client", b.name],
    ["Phone", "+" + b.phone],
    ["Services", b.label],
    ["Artist", b.artistName],
    ["When", when],
    ["Where", whereText(b)],
    ...(b.look ? [["Look to bring", b.look]] : []),
    ["Total", kes(b.total)],
    ["Deposit", kes(b.deposit) + (paid ? ` (receipt ${b.receipt})` : " (not paid yet)")],
    ["Balance at visit", kes(b.total - b.deposit)],
  ];

  const text = [heading, "", ...rows.map(([k, v]) => `${k}: ${v}`)].join("\n");
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:520px;color:#20181C">
    <h2 style="margin:0 0 4px;color:#B8325A">${esc(heading)}</h2>
    <p style="margin:0 0 16px;color:#6b5a60">${esc(when)} with ${esc(b.artistName)}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      ${rows
        .map(([k, v]) => `<tr><td style="padding:7px 0;border-top:1px solid #e6d6d3;color:#6b5a60;width:38%">${esc(k)}</td><td style="padding:7px 0;border-top:1px solid #e6d6d3;font-weight:600">${esc(v)}</td></tr>`)
        .join("")}
    </table>
    <p style="margin:16px 0 0"><a href="https://wa.me/${esc(b.phone)}" style="color:#B8325A">Message the client on WhatsApp</a></p>
  </div>`;

  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: process.env.ADMIN_EMAIL,
    subject,
    text,
    html,
  });
  return { status: "sent" };
}
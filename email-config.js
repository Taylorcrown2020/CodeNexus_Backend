// ========================================
// email-config.js — Diamondback Coding
// Nodemailer transport used by server.js.
//   const { transporter, verifyEmailConfig } = require('./email-config.js');
//
// Environment variables:
//   EMAIL_HOST       SMTP host            (default: smtp-relay.brevo.com)
//   EMAIL_PORT       SMTP port            (default: 587)
//   EMAIL_USER       SMTP username/login
//   EMAIL_PASS       SMTP password / SMTP key
//   EMAIL_FROM       Sender, e.g. Diamondback Coding <contact@diamondbackcoding.com>
//   EMAIL_REPLY_TO   Default Reply-To address
//
// Google Workspace instead of Brevo:
//   EMAIL_HOST=smtp.gmail.com  EMAIL_PORT=465
//   EMAIL_USER=contact@diamondbackcoding.com
//   EMAIL_PASS=<16 letter app password from the Google account>
//
// NOTE ON THE MIGRATION FROM GMAIL:
//   The previous version used `service: 'gmail'` with EMAIL_PASSWORD. Two things
//   changed — the transport is now Brevo's SMTP relay, and the password variable
//   is EMAIL_PASS (not EMAIL_PASSWORD), matching the rest of the platform. Set
//   EMAIL_PASS in Render or sending will fail on the first message.
//
//   Brevo SMTP credentials are NOT your Brevo API key. Find them under
//   Brevo → SMTP & API → SMTP. The API key is used separately for
//   transactional SMS (BREVO_API_KEY).
// ========================================

const nodemailer = require('nodemailer');
require('dotenv').config();

/* Values pasted into Render often carry stray spaces or quotes
   ("contact@diamondbackcoding.com " or "\"Diamondback\" <contact@...>").
   Those reach the mail server as a broken MAIL FROM and Gmail answers
   "501 5.5.2 Was expecting MAIL arg syntax of FROM:<address>". Clean them. */
const clean = (v) => String(v == null ? '' : v).trim().replace(/^['"]+|['"]+$/g, '').trim();
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
function extractAddress(v) {
    const s = clean(v);
    if (!s) return '';
    const m = /<\s*([^<>]+?)\s*>/.exec(s);
    const a = clean(m ? m[1] : s);
    return EMAIL_RE.test(a) ? a.toLowerCase() : '';
}
function extractName(v) {
    const s = clean(v);
    const i = s.indexOf('<');
    return i > 0 ? clean(s.slice(0, i)) : '';
}

const EMAIL_HOST = clean(process.env.EMAIL_HOST) || 'smtp-relay.brevo.com';
const EMAIL_PORT = clean(process.env.EMAIL_PORT) || '587';
const EMAIL_USER = clean(process.env.EMAIL_USER);
let EMAIL_PASS = clean(process.env.EMAIL_PASS || process.env.EMAIL_PASSWORD); // legacy fallback
// Google shows app passwords as four groups ("abcd efgh ijkl mnop"); the spaces are not part of it.
if (/gmail|google/i.test(EMAIL_HOST) && /^[a-z]{4}( [a-z]{4}){3}$/i.test(EMAIL_PASS)) EMAIL_PASS = EMAIL_PASS.replace(/ /g, '');

// The address mail is sent from. A Brevo SMTP login (xxxx@smtp-brevo.com) is a
// login, not a mailbox, so it is never used as the sender.
const LOGIN_IS_MAILBOX = !!extractAddress(EMAIL_USER) && !/@smtp-brevo\.com$|@smtp-relay\./i.test(EMAIL_USER);
const SENDER_ADDRESS = extractAddress(process.env.EMAIL_FROM)
    || (LOGIN_IS_MAILBOX ? extractAddress(EMAIL_USER) : '')
    || 'contact@diamondbackcoding.com';
const SENDER_NAME = extractName(process.env.EMAIL_FROM) || 'Diamondback Coding';
const fromHeader = (name) => ({ name: clean(name) || SENDER_NAME, address: SENDER_ADDRESS });

const transporter = nodemailer.createTransport({
    host: EMAIL_HOST,
    port: parseInt(EMAIL_PORT, 10),
    secure: EMAIL_PORT === '465',   // implicit TLS on 465, STARTTLS on 587
    auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS,
    },
    pool: true,
    maxConnections: 3,
    maxMessages: 50,
});

// Fill in From / Reply-To when the caller omits them, so no mail goes out
// with a bare envelope sender.
// Every screen builds its own From. Whatever it built, the message goes out
// from one valid sender address; only the display name is kept.
transporter.use('compile', (mail, callback) => {
    const f = mail.data.from;
    const given = typeof f === 'object' && f ? (f.address || '') : String(f || '');
    const givenName = typeof f === 'object' && f ? (f.name || '') : extractName(given);
    const addr = extractAddress(given);
    // Google only sends as the signed-in mailbox (or its aliases), so on Gmail
    // everything goes out as the sender address. On Brevo a valid address the
    // screen asked for is kept, unless it is the SMTP login.
    const isLogin = addr && addr === EMAIL_USER.toLowerCase() && !LOGIN_IS_MAILBOX;
    const useGiven = addr && !isLogin && !/gmail|google/i.test(EMAIL_HOST);
    mail.data.from = useGiven ? { name: givenName || SENDER_NAME, address: addr } : fromHeader(givenName);
    if (!mail.data.replyTo) {
        mail.data.replyTo = extractAddress(process.env.EMAIL_REPLY_TO) || SENDER_ADDRESS;
    }
    // Nodemailer builds MAIL FROM from this address, so it is always clean now.
    callback();
});

// server.js awaits this on startup. Returns false instead of throwing so a
// misconfigured mailer doesn't take the whole process down.
async function verifyEmailConfig() {
    try {
        if (!EMAIL_USER || !EMAIL_PASS) {
            console.warn('[EMAIL] EMAIL_USER / EMAIL_PASS not set — email sending will fail until configured.');
            return false;
        }
        await transporter.verify();
        console.log(`[EMAIL] SMTP transport verified for Diamondback Coding. Host ${EMAIL_HOST}:${EMAIL_PORT}, sending as ${SENDER_ADDRESS}.`);
        return true;
    } catch (err) {
        console.error('[EMAIL] SMTP verification failed:', err.message);
        return false;
    }
}

module.exports = { transporter, verifyEmailConfig, SENDER_ADDRESS, fromHeader, extractAddress };
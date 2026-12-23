import { supabaseAdmin } from "../../../config/supabase.js";
import { getSender } from "../../notifications/notificationEmail.worker.js";

const reply = (res, status, message, data) => res.status(status).json({ success: status < 400, message, data });
const addressOf = async (id) => (await supabaseAdmin.auth.admin.getUserById(id)).data?.user?.email;

export async function getUserEmail(req, res, next) {
  try { return reply(res, 200, "OK", { email: (await addressOf(req.params.profileId)) || null }); }
  catch (error) { return next(error); }
}

export async function sendUserEmail(req, res, next) {
  try {
    const { subject, html, cc, bcc, attachments = [] } = req.body || {};
    if (!String(subject || "").trim() || !String(html || "").trim()) return reply(res, 400, "Add a subject and a message.");
    const to = await addressOf(req.params.profileId);
    if (!to) return reply(res, 404, "This user has no email address.");
    const sender = getSender();
    if (!sender) return reply(res, 503, "Email is not configured on the server.");
    await sender.mailer.sendMail({
      from: sender.from, to, cc: cc || undefined, bcc: bcc || undefined,
      subject: String(subject).trim(), html: String(html),
      text: String(html).replace(/<[^>]+>/g, " "),
      // Only inline base64 content is accepted, never server paths or URLs.
      attachments: attachments.slice(0, 5).map((a) => ({ filename: String(a.filename), content: String(a.content), encoding: "base64" })),
    });
    console.info(`Admin email sent to profile ${req.params.profileId} by ${req.admin?.id}`);
    return reply(res, 200, "Email sent.");
  } catch (error) { return next(error); }
}

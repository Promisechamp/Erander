import {
  createAuthClient,
  setSessionCookies,
  clearSessionCookies,
} from "./authSession.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { env } from "../../config/env.js";

const valid = (value) => typeof value === "string" && value.length >= 8 && value.length <= 72;
const reply = (res, status, message) => res.status(status).json({ success: status < 400, message });

export async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) return reply(res, 400, "Enter your email address.");
    const redirectTo = `${env.frontendUrl.replace(/\/+$/, "")}/reset-password`;
    const { error } = await createAuthClient().auth.resetPasswordForEmail(email, { redirectTo });
    if (error) console.error("Password reset email:", error.message);
    // Same answer either way, so nobody can probe which emails have accounts.
    return reply(res, 200, "If that email has an account, a reset link is on its way.");
  } catch (error) { return next(error); }
}

export async function resetPassword(req, res, next) {
  try {
    const { accessToken, password } = req.body || {};
    if (!valid(password)) return reply(res, 400, "Use 8 to 72 characters.");
    const { data, error } = await supabaseAdmin.auth.getUser(String(accessToken || ""));
    let methods = [];
    try { methods = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url")).amr || []; } catch {}
    // Only a session opened from an emailed link may skip the current password.
    if (error || !data?.user || !methods.some((m) => ["otp", "recovery"].includes(m.method))) {
      return reply(res, 400, "This reset link is invalid or has expired.");
    }
    const update = await supabaseAdmin.auth.admin.updateUserById(data.user.id, { password });
    if (update.error) return reply(res, 400, update.error.message);
    await supabaseAdmin.auth.admin.signOut(accessToken, "global");
    return reply(res, 200, "Password updated. Please sign in.");
  } catch (error) { return next(error); }
}

export async function changePassword(req, res, next) {
  try {
    const { email, currentPassword, newPassword } = req.body || {};
    if (!valid(newPassword)) return reply(res, 400, "Use 8 to 72 characters.");
    const { data, error } = await createAuthClient().auth.signInWithPassword({ email: String(email || "").trim(), password: String(currentPassword || "") });
    if (error || !data?.user) return reply(res, 400, "Your current password is incorrect.");
    const update = await supabaseAdmin.auth.admin.updateUserById(data.user.id, { password: newPassword });
    if (update.error) return reply(res, 400, update.error.message);
    return reply(res, 200, "Password changed.");
  } catch (error) { return next(error); }
}

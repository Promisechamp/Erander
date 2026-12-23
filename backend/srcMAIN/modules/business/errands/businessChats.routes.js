import { Router } from "express";
import { getDatabasePool } from "../../../config/database.js";
import { requireBusinessAuth } from "../../../middleware/requireBusinessAuth.js";
import { requireCsrf } from "../../../middleware/csrfProtection.js";
import { openBusinessInternalDiscussion, getBusinessInternalDiscussion, sendBusinessInternalMessage, getBusinessInternalAttachment } from "./businessInternalDiscussion.controller.js";
import {
  acceptChatDisclosure, archiveChat, closeChat, getChatAttachment, getChatDetails,
  getErrandChatTargets, hideChat, openErrandChat, reopenChat, reportChat, sendChatMessage, unarchiveChat,
} from "../../chats/chat.controller.js";

const router = Router();
router.use(requireBusinessAuth);

// Internal business discussions are separate chat_type records in the existing chat tables.
router.post("/internal/errands/:errandId/open", requireCsrf, openBusinessInternalDiscussion);
router.get("/internal/attachments/:attachmentId", getBusinessInternalAttachment);
router.get("/internal/:chatId", getBusinessInternalDiscussion);
router.post("/internal/:chatId/messages", requireCsrf, sendBusinessInternalMessage);

// Any active member of the business can work a business errand conversation.
// The conversation's customer-side participant is the errand requester, so
// members act as that party; this fixes "You are not a party to this errand
// conversation" for members who did not personally create the errand.
async function requireBusinessChat(req, res, next) {
  try {
    const businessId = req.business?.business_id;
    const chatId = req.params.chatId;
    if (!businessId || !chatId) return res.status(404).json({ success: false, message: "Conversation not found." });
    const result = await getDatabasePool().query(
      `SELECT c.customer_id FROM public.erand_chats c
         JOIN public.erands e ON e.id = c.erand_id
        WHERE c.id = $1::uuid AND c.chat_type = 'customer_erander' AND e.business_id = $2::uuid LIMIT 1`,
      [chatId, businessId],
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, message: "Conversation not found in this business workspace." });
    req.chatActorId = result.rows[0].customer_id;
    req.businessActor = true;
    return next();
  } catch (error) { return next(error); }
}

// Starting a conversation: the actor is the business errand's requester.
async function resolveBusinessErrandActor(req, res, next) {
  try {
    const businessId = req.business?.business_id;
    const errandId = req.params.errandId;
    if (!businessId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(errandId || ""))) {
      return res.status(404).json({ success: false, message: "Errand not found." });
    }
    const result = await getDatabasePool().query(
      `SELECT requested_by FROM public.erands WHERE id = $1::uuid AND business_id = $2::uuid AND deleted_at IS NULL LIMIT 1`,
      [errandId, businessId],
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, message: "Errand not found in this business workspace." });
    req.chatActorId = result.rows[0].requested_by;
    req.businessActor = true;
    return next();
  } catch (error) { return next(error); }
}

router.get("/errands/:errandId/targets", resolveBusinessErrandActor, getErrandChatTargets);
router.post("/errands/:errandId/:eranderId/open", requireCsrf, resolveBusinessErrandActor, openErrandChat);

async function preventInternalAttachmentAccess(req, res, next) {
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(req.params.attachmentId || ""))) return next();
    const result = await getDatabasePool().query(
      `SELECT c.chat_type FROM public.erand_chat_attachments a
       JOIN public.erand_chats c ON c.id = a.chat_id
       WHERE a.id = $1::uuid LIMIT 1`,
      [req.params.attachmentId],
    );
    if (result.rows[0]?.chat_type === "business_internal") {
      return res.status(404).json({ success: false, message: "This attachment was not found." });
    }
    return next();
  } catch (error) { return next(error); }
}

router.get("/:chatId", requireBusinessChat, getChatDetails);
router.post("/:chatId/disclosure", requireCsrf, requireBusinessChat, acceptChatDisclosure);
router.post("/:chatId/messages", requireCsrf, requireBusinessChat, sendChatMessage);
router.post("/:chatId/reports", requireCsrf, requireBusinessChat, reportChat);
router.post("/:chatId/close", requireCsrf, requireBusinessChat, closeChat);
router.post("/:chatId/reopen", requireCsrf, requireBusinessChat, reopenChat);
router.post("/:chatId/archive", requireCsrf, requireBusinessChat, archiveChat);
router.post("/:chatId/unarchive", requireCsrf, requireBusinessChat, unarchiveChat);
router.delete("/:chatId", requireCsrf, requireBusinessChat, hideChat);
router.get("/attachments/:attachmentId", preventInternalAttachmentAccess, getChatAttachment);

export default router;

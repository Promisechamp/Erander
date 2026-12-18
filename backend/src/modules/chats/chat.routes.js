import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireAdminAuth } from "../../middleware/requireAdminAuth.js";
import { requireCsrf } from "../../middleware/csrfProtection.js";
import { getDatabasePool } from "../../config/database.js";
import {
  acceptChatDisclosure, archiveChat, closeChat, getAdminChatAttachment,
  getAdminChatDetails, getChatAttachment, getChatDetails, getErrandChatTargets,
  hideChat, listAdminChatReports, listAdminChats, listChats, openErrandChat,
  reopenChat, reportChat, sendChatMessage, unarchiveChat, updateAdminChatReport,
  updateErrandChatPreference,
} from "./chat.controller.js";

const router = Router();
router.use(requireAuth);

async function preventPersonalCustomerAccessToBusinessChats(req, res, next) {
  try {
    const chatId = req.params.chatId;
    if (!chatId) return next();
    const result = await getDatabasePool().query(
      `SELECT c.customer_id, c.chat_type, e.business_id
         FROM public.erand_chats c
         JOIN public.erands e ON e.id = c.erand_id
        WHERE c.id = $1::uuid LIMIT 1`,
      [chatId],
    );
    const chat = result.rows[0];
    if (chat?.chat_type === "business_internal" || (chat?.business_id && chat.customer_id === req.user?.id)) {
      return res.status(404).json({ success: false, message: "This conversation belongs to a business workspace." });
    }
    return next();
  } catch (error) { return next(error); }
}

async function preventPersonalCustomerAccessToBusinessChatAttachments(req, res, next) {
  try {
    const attachmentId = req.params.attachmentId;
    if (!attachmentId) return next();
    const result = await getDatabasePool().query(
      `SELECT c.customer_id, c.chat_type, e.business_id
         FROM public.erand_chat_attachments a
         JOIN public.erand_chats c ON c.id = a.chat_id
         JOIN public.erands e ON e.id = c.erand_id
        WHERE a.id = $1::uuid LIMIT 1`,
      [attachmentId],
    );
    const attachment = result.rows[0];
    if (attachment?.chat_type === "business_internal" || (attachment?.business_id && attachment.customer_id === req.user?.id)) {
      return res.status(404).json({ success: false, message: "This attachment belongs to a business workspace." });
    }
    return next();
  } catch (error) { return next(error); }
}

router.get("/errands/:errandId/targets", getErrandChatTargets);
router.post("/errands/:errandId/:eranderId/open", requireCsrf, openErrandChat);
router.patch("/errands/:errandId/inbound-preference", requireCsrf, updateErrandChatPreference);
router.get("/", listChats);
router.get("/:chatId", preventPersonalCustomerAccessToBusinessChats, getChatDetails);
router.post("/:chatId/disclosure", requireCsrf, preventPersonalCustomerAccessToBusinessChats, acceptChatDisclosure);
router.post("/:chatId/messages", requireCsrf, preventPersonalCustomerAccessToBusinessChats, sendChatMessage);
router.get("/attachments/:attachmentId", preventPersonalCustomerAccessToBusinessChatAttachments, getChatAttachment);
router.post("/:chatId/reports", requireCsrf, preventPersonalCustomerAccessToBusinessChats, reportChat);
router.post("/:chatId/close", requireCsrf, preventPersonalCustomerAccessToBusinessChats, closeChat);
router.post("/:chatId/reopen", requireCsrf, preventPersonalCustomerAccessToBusinessChats, reopenChat);
router.post("/:chatId/archive", requireCsrf, preventPersonalCustomerAccessToBusinessChats, archiveChat);
router.post("/:chatId/unarchive", requireCsrf, preventPersonalCustomerAccessToBusinessChats, unarchiveChat);
router.post("/:chatId/hide", requireCsrf, preventPersonalCustomerAccessToBusinessChats, hideChat);
router.delete("/:chatId", requireCsrf, preventPersonalCustomerAccessToBusinessChats, hideChat);

const adminRouter = Router();
adminRouter.use(requireAdminAuth);
adminRouter.get("/", listAdminChats);
adminRouter.get("/reports", listAdminChatReports);
adminRouter.get("/attachments/:attachmentId", getAdminChatAttachment);
adminRouter.get("/:chatId", getAdminChatDetails);
adminRouter.patch("/reports/:reportId", requireCsrf, updateAdminChatReport);

export { adminRouter as adminChatRouter };
export default router;

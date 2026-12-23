import { Router } from "express";
import { requireBusinessAuth } from "../../../middleware/requireBusinessAuth.js";
import { requireCsrf } from "../../../middleware/csrfProtection.js";
import { addBusinessFavoriteEranderByEmail, addBusinessFavoriteErander, listBusinessFavoriteErranders, removeBusinessFavoriteErander } from "./businessFavoriteErranders.controller.js";

const router = Router();
router.use(requireBusinessAuth);
router.get("/", listBusinessFavoriteErranders);
router.post("/by-email", requireCsrf, addBusinessFavoriteEranderByEmail);
router.post("/:eranderId", requireCsrf, addBusinessFavoriteErander);
router.delete("/:eranderId", requireCsrf, removeBusinessFavoriteErander);
export default router;

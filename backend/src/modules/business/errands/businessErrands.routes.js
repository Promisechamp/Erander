import { Router } from "express";
import { requireBusinessAuth } from "../../../middleware/requireBusinessAuth.js";
import { requireCsrf } from "../../../middleware/csrfProtection.js";
import { createBusinessErrand, listBusinessErrands } from "../../erands/erand.controller.js";
const router=Router();router.use(requireBusinessAuth);router.get("/",listBusinessErrands);router.post("/",requireCsrf,(req,res,next)=>{const p=req.business?.permissions||{},role=req.business?.membership_role;const allowed=role==="owner"||p.create_errands===true||(p.create_errands===undefined&&["admin","manager"].includes(role));if(!allowed)return res.status(403).json({success:false,message:"Your business role cannot create errands."});return next();},createBusinessErrand);export default router;

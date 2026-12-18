import { createHash, randomBytes, randomUUID } from "node:crypto";
import { getDatabasePool } from "../../../config/database.js";
import { createAuthClient } from "../../auth/authSession.js";
import { supabaseAdmin } from "../../../config/supabase.js";
import { setBusinessSessionCookies } from "../auth/businessAuthSession.js";
import { initializePaystackTransaction, verifyPaystackTransaction } from "../../payments/paystack.service.js";
import { ensureWalletFinancialAccount, ensureSystemAccount, insertLedgerPair } from "../../wallets/wallet.actions.controller.js";
import { notifyApprovalDecision, notifyApprovalRequested } from "../../notifications/notification.events.js";
import { hasBusinessPermission } from "../../../middleware/businessPermissions.js";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PERMISSIONS=new Set(["manage_business","manage_members","manage_budgets","manage_approvals","create_errands","fund_errands","view_reports","edit_errands","close_errands","delete_errands","manage_errands","approve_procurement"]);
class OpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
function fail(res,e){if(e instanceof OpError)return res.status(e.status).json({success:false,message:e.message});if(e?.code==="23505")return res.status(409).json({success:false,message:"A conflicting business record already exists."});if(e?.code==="23503"||e?.code==="23514")return res.status(400).json({success:false,message:"The submitted information conflicts with business membership or database rules."});console.error("Business operations:",e?.message||e);return res.status(500).json({success:false,message:"We couldn't process this business operation right now."});}
function ctx(req){if(!req.business?.business_id||!req.user?.id)throw new OpError("An active business session is required.",401);return{businessId:req.business.business_id,userId:req.user.id,membership:req.business};}
function requirePerm(req,key){const c=ctx(req);if(!hasBusinessPermission(c.membership,key))throw new OpError("Your business role does not have permission to perform this action.",403);return c;}
function textValue(v,max=500){if(v===undefined||v===null||v==="")return null;if(typeof v!=="string")throw new OpError("Text fields must contain text.");const s=v.trim();if(s.length>max)throw new OpError(`Text must not exceed ${max} characters.`);return s||null;}
function amount(v,label="Amount",zero=false){const s=String(v??"").trim();if(!/^\d{1,12}(?:\.\d{1,2})?$/.test(s)||!Number.isFinite(Number(s))||(zero?Number(s)<0:Number(s)<=0))throw new OpError(`${label} is invalid.`);return s;}

export async function listBusinessMembers(req,res){try{const{businessId}=ctx(req);if(!["manage_members","manage_budgets","manage_approvals"].some((key)=>hasBusinessPermission(req.business,key)))throw new OpError("Your business role does not have permission to view business members.",403);const r=await getDatabasePool().query(`SELECT bm.id,bm.user_id,bm.membership_role,bm.membership_status,bm.permissions,bm.joined_at,bm.created_at,p.email,p.first_name,p.last_name,p.display_name,p.avatar_url FROM public.business_members bm JOIN public.profiles p ON p.id=bm.user_id WHERE bm.business_id=$1 ORDER BY CASE bm.membership_role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'manager' THEN 2 ELSE 3 END,bm.created_at`,[businessId]);return res.json({success:true,data:{members:r.rows}});}catch(e){return fail(res,e);}}
export async function inviteBusinessMember(req,res){try{const{businessId,userId}=requirePerm(req,"manage_members");const email=String(req.body?.email||"").trim().toLowerCase(),role=String(req.body?.membership_role||"member").toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new OpError("Provide a valid invitation email.");if(!["admin","manager","member"].includes(role))throw new OpError("Choose admin, manager or member.");const perms={};for(const[k,v]of Object.entries(req.body?.permissions||{})){if(!PERMISSIONS.has(k)||typeof v!=="boolean")throw new OpError("One or more permissions are invalid.");perms[k]=v;}const token=randomBytes(32).toString("hex"),hash=createHash("sha256").update(token).digest("hex");const r=await getDatabasePool().query(`INSERT INTO public.business_membership_invitations(business_id,email,membership_role,permissions,invited_by,token_hash,expires_at) VALUES($1,$2,$3,$4::jsonb,$5,$6,NOW()+INTERVAL '7 days') RETURNING id,email,membership_role,permissions,status,expires_at,created_at`,[businessId,email,role,JSON.stringify(perms),userId,hash]);const base=String(process.env.FRONTEND_URL||"").replace(/\/$/,"");const invitationUrl=base?`${base}/business/invitations/accept?token=${token}`:null;const business=await getDatabasePool().query(`SELECT name FROM public.businesses WHERE id=$1`,[businessId]);const businessName=business.rows[0]?.name||"a business";if(invitationUrl){const subject=`Invitation to join ${businessName} on ERANDER`;const text=`You have been invited to join ${businessName} on ERANDER as a ${role}. Create your login and accept the invitation using this one-time link: ${invitationUrl}\n\nThe link expires in seven days. If you were not expecting this invitation, you can ignore this email.`;const html=`<p>You have been invited to join <strong>${businessName}</strong> on ERANDER as a ${role}.</p><p><a href="${invitationUrl}">Create your login and accept the invitation</a></p><p>This one-time link expires in seven days. If you were not expecting this invitation, you can ignore this email.</p>`;await getDatabasePool().query(`INSERT INTO public.notification_email_outbox(recipient_email,subject,text_body,html_body) VALUES($1,$2,$3,$4)`,[email,subject,text,html]);}return res.status(201).json({success:true,message:invitationUrl?"Invitation created and queued for email delivery. The secure link is also available to copy.":"Invitation created. Configure FRONTEND_URL to generate a shareable invitation link.",data:{invitation:r.rows[0],invitation_token:token,invitation_url:invitationUrl}});}catch(e){return fail(res,e);}}
export async function acceptExistingBusinessInvitation(req,res){
  const token=String(req.body?.token||"").trim();
  const userId=req.user?.id;
  const email=String(req.user?.email||"").trim().toLowerCase();
  if(!userId||!email)return res.status(401).json({success:false,message:"Sign in to your existing ERANDER account before accepting this invitation."});
  if(!/^[a-f0-9]{64}$/i.test(token))return res.status(400).json({success:false,message:"The invitation token is invalid."});
  const authSession=req.authSession||{access_token:req.cookies?.erander_access,refresh_token:req.cookies?.erander_refresh||null,expires_in:3600};
  if(!authSession.access_token)return res.status(401).json({success:false,message:"Your personal ERANDER session is missing. Sign in again and reopen the invitation."});
  const c=await getDatabasePool().connect();
  try{
    await c.query("BEGIN");
    const result=await c.query(`SELECT i.*,b.name AS business_name FROM public.business_membership_invitations i
      JOIN public.businesses b ON b.id=i.business_id WHERE i.token_hash=$1 FOR UPDATE OF i`,[createHash("sha256").update(token).digest("hex")]);
    const invitation=result.rows[0];
    if(!invitation)throw new OpError("This invitation is invalid or has already been used.",404);
    if(invitation.status!=="pending"||new Date(invitation.expires_at)<=new Date())throw new OpError("This invitation has expired or is no longer available.",409);
    if(String(invitation.email||"").trim().toLowerCase()!==email)throw new OpError("This invitation was sent to a different email address. Sign in with the invited email account.",403);
    const profile=await c.query(`SELECT id FROM public.profiles WHERE id=$1`,[userId]);
    if(!profile.rowCount)throw new OpError("Your ERANDER profile could not be found. Complete your personal account setup before joining a business.",409);
    const existingMember=await c.query(`SELECT membership_role,membership_status FROM public.business_members WHERE business_id=$1 AND user_id=$2 FOR UPDATE`,[invitation.business_id,userId]);
    if(existingMember.rows[0]?.membership_role==="owner")throw new OpError("The business owner account cannot accept a staff invitation.",409);
    if(existingMember.rows[0]?.membership_status==="active")throw new OpError("This ERANDER account is already an active member of the business.",409);
    const member=await c.query(`INSERT INTO public.business_members(business_id,user_id,membership_role,membership_status,permissions,invited_by,joined_at)
      VALUES($1,$2,$3,'active',$4::jsonb,$5,NOW())
      ON CONFLICT (business_id,user_id) DO UPDATE SET membership_role=EXCLUDED.membership_role,membership_status='active',
        permissions=EXCLUDED.permissions,invited_by=EXCLUDED.invited_by,joined_at=NOW(),updated_at=NOW()
      WHERE public.business_members.membership_role<>'owner'
      RETURNING id,membership_role,membership_status`,[invitation.business_id,userId,invitation.membership_role,JSON.stringify(invitation.permissions||{}),invitation.invited_by||null]);
    if(!member.rowCount)throw new OpError("The business owner account cannot be replaced through an invitation.",409);
    await c.query(`UPDATE public.business_membership_invitations SET status='accepted',accepted_by=$2,accepted_at=NOW(),updated_at=NOW() WHERE id=$1`,[invitation.id,userId]);
    await c.query(`INSERT INTO public.audit_logs(event_category,actor_id,action,entity_type,entity_id,after_data,metadata)
      VALUES('business_operations',$1::uuid,'business_invitation_accepted','business_member',$2,$3::jsonb,$4::jsonb)`,[userId,member.rows[0].id,JSON.stringify(member.rows[0]),JSON.stringify({business_id:invitation.business_id,invitation_id:invitation.id})]);
    await c.query("COMMIT");
    setBusinessSessionCookies(res,authSession,invitation.business_id,req.cookies?.erander_remember==="1");
    return res.status(200).json({success:true,message:`You have joined ${invitation.business_name} using your existing ERANDER account.`,data:{business_id:invitation.business_id,business_name:invitation.business_name,membership_role:member.rows[0].membership_role}});
  }catch(e){await c.query("ROLLBACK").catch(()=>{});return fail(res,e);}finally{c.release();}
}

export async function acceptBusinessInvitation(req,res){
  const token=String(req.body?.token||"").trim();
  const password=typeof req.body?.password==="string"?req.body.password:"";
  const firstName=typeof req.body?.first_name==="string"?req.body.first_name.trim().slice(0,80):"";
  const lastName=typeof req.body?.last_name==="string"?req.body.last_name.trim().slice(0,80):"";
  const phone=typeof req.body?.phone==="string"?req.body.phone.trim().slice(0,30):"";
  if(!/^[a-f0-9]{64}$/i.test(token))return res.status(400).json({success:false,message:"The invitation token is invalid."});
  if(password.length<8||password.length>128||!firstName||!lastName||!phone)return res.status(400).json({success:false,message:"Enter your first name, last name, phone number and a password of at least 8 characters."});
  if(!supabaseAdmin)return res.status(503).json({success:false,message:"Invitation account creation is not configured."});
  const c=await getDatabasePool().connect();let createdUserId=null;
  try{
    await c.query("BEGIN");
    const r=await c.query(`SELECT i.*,b.name AS business_name FROM public.business_membership_invitations i JOIN public.businesses b ON b.id=i.business_id WHERE i.token_hash=$1 FOR UPDATE OF i`,[createHash("sha256").update(token).digest("hex")]);
    const invitation=r.rows[0];
    if(!invitation)throw new OpError("This invitation is invalid or already used.",404);
    if(invitation.status!=="pending"||new Date(invitation.expires_at)<=new Date())throw new OpError("This invitation has expired or is no longer available.",409);
    const created=await supabaseAdmin.auth.admin.createUser({email:invitation.email,password,email_confirm:true,user_metadata:{first_name:firstName,last_name:lastName,phone,role:"customer"}});
    if(created.error||!created.data?.user){const message=created.error?.message?.toLowerCase()||"";if(message.includes("already")||created.error?.code==="email_exists")throw new OpError("An account already exists with this email. Sign in to that ERANDER account and reopen this invitation link to join the business.",409);throw new OpError("We could not create your account. Check your details and try again.",400);}
    const user=created.data.user;createdUserId=user.id;
    await c.query(`INSERT INTO public.profiles(id,email,first_name,last_name,phone,user_roles) VALUES($1,$2,$3,$4,$5,'["customer"]'::jsonb) ON CONFLICT(id) DO NOTHING`,[user.id,invitation.email,firstName,lastName,phone]);
    await c.query(`INSERT INTO public.business_members(business_id,user_id,membership_role,membership_status,permissions,joined_at) VALUES($1,$2,$3,'active',$4::jsonb,NOW())`,[invitation.business_id,user.id,invitation.membership_role,JSON.stringify(invitation.permissions||{})]);
    await c.query(`UPDATE public.business_membership_invitations SET status='accepted',accepted_by=$2,accepted_at=NOW(),updated_at=NOW() WHERE id=$1`,[invitation.id,user.id]);
    await c.query("COMMIT");
    const signed=await createAuthClient().auth.signInWithPassword({email:invitation.email,password});
    if(!signed.error&&signed.data?.session)setBusinessSessionCookies(res,signed.data.session,invitation.business_id,true);
    return res.status(201).json({success:true,message:"Your account is ready and you have joined the business workspace.",data:{business_id:invitation.business_id,business_name:invitation.business_name,membership_role:invitation.membership_role}});
  }catch(e){try{await c.query("ROLLBACK");}catch{}if(createdUserId&&supabaseAdmin){try{await supabaseAdmin.auth.admin.deleteUser(createdUserId);}catch(cleanupError){console.error("Invitation account cleanup:",cleanupError?.message);}}return fail(res,e);}finally{c.release();}
}

export async function updateBusinessMember(req,res){
  try{
    const{businessId}=requirePerm(req,"manage_members"),id=String(req.params.memberId||"");
    if(!UUID.test(id))throw new OpError("A valid member ID is required.");
    const role=req.body?.membership_role===undefined?null:String(req.body.membership_role).toLowerCase();
    const status=req.body?.membership_status===undefined?null:String(req.body.membership_status).toLowerCase();
    if(role&&!['admin','manager','member'].includes(role))throw new OpError("The requested role is invalid.");
    if(status&&!['active','suspended','removed'].includes(status))throw new OpError("The requested membership status is invalid.");
    let perms=null;
    if(req.body?.permissions!==undefined){perms={};for(const[k,v]of Object.entries(req.body.permissions||{})){if(!PERMISSIONS.has(k)||typeof v!=="boolean")throw new OpError("One or more permissions are invalid.");perms[k]=v;}}
    const password=req.body?.password;
    if(password!==undefined){
      if(typeof password!=="string"||password.length<8||password.length>128)throw new OpError("A member password must contain 8 to 128 characters.");
      if(!supabaseAdmin)throw new OpError("Secure password administration is not configured.",503);
      const member=await getDatabasePool().query(`SELECT bm.user_id FROM public.business_members bm WHERE bm.business_id=$1 AND bm.id=$2 AND bm.membership_role<>'owner'`,[businessId,id]);
      if(!member.rowCount)throw new OpError("Member not found or is the protected business owner.",404);
      const changed=await supabaseAdmin.auth.admin.updateUserById(member.rows[0].user_id,{password});
      if(changed.error)throw new OpError("The member password could not be changed.",502);
    }
    const r=await getDatabasePool().query(`UPDATE public.business_members SET membership_role=COALESCE($3,membership_role),membership_status=COALESCE($4,membership_status),permissions=COALESCE($5::jsonb,permissions),updated_at=NOW() WHERE business_id=$1 AND id=$2 AND membership_role<>'owner' RETURNING id,user_id,membership_role,membership_status,permissions`,[businessId,id,role,status,perms?JSON.stringify(perms):null]);
    if(!r.rowCount)throw new OpError("Member not found or is the protected business owner.",404);
    return res.json({success:true,message:password!==undefined?"Member access and password updated.":"Member access updated.",data:{member:r.rows[0]}});
  }catch(e){return fail(res,e);}
}

export async function listBusinessBudgets(req,res){try{const{businessId}=requirePerm(req,"manage_budgets");const r=await getDatabasePool().query(`SELECT * FROM public.business_budgets WHERE business_id=$1 ORDER BY is_active DESC,starts_at DESC`,[businessId]);return res.json({success:true,data:{budgets:r.rows}});}catch(e){return fail(res,e);}}
export async function createBusinessBudget(req,res){try{const{businessId,userId}=requirePerm(req,"manage_budgets"),name=textValue(req.body?.name,120);if(!name)throw new OpError("A budget name is required.");const amt=amount(req.body?.amount_limit,"Budget limit"),currency=String(req.body?.currency_code||"NGN").toUpperCase(),period=String(req.body?.period||"monthly").toLowerCase();if(!/^[A-Z]{3}$/.test(currency))throw new OpError("Currency code is invalid.");if(!["weekly","monthly","quarterly","yearly","custom"].includes(period))throw new OpError("Budget period is invalid.");const r=await getDatabasePool().query(`INSERT INTO public.business_budgets(business_id,name,description,amount_limit,currency_code,period,starts_at,ends_at,created_by) VALUES($1,$2,$3,$4,$5,$6,COALESCE($7::timestamptz,NOW()),$8::timestamptz,$9) RETURNING *`,[businessId,name,textValue(req.body?.description,1000),amt,currency,period,req.body?.starts_at||null,req.body?.ends_at||null,userId]);return res.status(201).json({success:true,data:{budget:r.rows[0]}});}catch(e){return fail(res,e);}}
export async function setBusinessBudgetStatus(req,res){
  let client;
  try{
    const {businessId,userId}=requirePerm(req,"manage_budgets");
    const id=String(req.params?.budgetId||"");
    const isActive=req.body?.is_active;
    if(!UUID.test(id)||typeof isActive!=="boolean")throw new OpError("A valid budget and active/inactive status are required.");
    client=await getDatabasePool().connect();
    await client.query("BEGIN");
    const result=await client.query(`UPDATE public.business_budgets SET is_active=$3,updated_at=NOW() WHERE id=$1 AND business_id=$2 RETURNING *`,[id,businessId,isActive]);
    if(!result.rowCount)throw new OpError("Business budget not found.",404);
    await client.query(`INSERT INTO public.audit_logs(event_category,actor_id,action,entity_type,entity_id,after_data,metadata) VALUES('business_operations',$1::uuid,$2,'business_budget',$3,$4::jsonb,$5::jsonb)`,[userId,isActive?"business_budget_activated":"business_budget_deactivated",id,JSON.stringify({is_active:isActive}),JSON.stringify({business_id:businessId})]);
    await client.query("COMMIT");
    return res.json({success:true,data:{budget:result.rows[0]}});
  }catch(e){if(client)await client.query("ROLLBACK").catch(()=>{});return fail(res,e);}finally{client?.release();}
}
export async function setMemberSpendingLimit(req,res){try{const{businessId,userId}=requirePerm(req,"manage_budgets"),memberId=String(req.body?.user_id||""),currency=String(req.body?.currency_code||"NGN").toUpperCase();if(!UUID.test(memberId)||!/^[A-Z]{3}$/.test(currency))throw new OpError("Select a valid member and currency.");const member=await getDatabasePool().query(`SELECT 1 FROM public.business_members WHERE business_id=$1 AND user_id=$2 AND membership_status='active'`,[businessId,memberId]);if(!member.rowCount)throw new OpError("Spending limits can only be assigned to active members of this business.",404);const opt=(v,n)=>v===undefined||v===null||v===""?null:amount(v,n);const r=await getDatabasePool().query(`INSERT INTO public.business_member_spending_limits(business_id,user_id,currency_code,per_errand_limit,daily_limit,weekly_limit,monthly_limit,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(business_id,user_id,currency_code) DO UPDATE SET per_errand_limit=EXCLUDED.per_errand_limit,daily_limit=EXCLUDED.daily_limit,weekly_limit=EXCLUDED.weekly_limit,monthly_limit=EXCLUDED.monthly_limit,updated_at=NOW() RETURNING *`,[businessId,memberId,currency,opt(req.body?.per_errand_limit,"Per-errand limit"),opt(req.body?.daily_limit,"Daily limit"),opt(req.body?.weekly_limit,"Weekly limit"),opt(req.body?.monthly_limit,"Monthly limit"),userId]);return res.json({success:true,data:{limit:r.rows[0]}});}catch(e){return fail(res,e);}}
export async function getBusinessApprovalPolicy(req,res){try{const{businessId}=requirePerm(req,"manage_approvals");const r=await getDatabasePool().query(`SELECT * FROM public.business_approval_policies WHERE business_id=$1`,[businessId]);return res.json({success:true,data:{policy:r.rows[0]||null}});}catch(e){return fail(res,e);}}
export async function saveBusinessApprovalPolicy(req,res){try{const{businessId,userId}=requirePerm(req,"manage_approvals"),currency=String(req.body?.currency_code||"NGN").toUpperCase(),threshold=amount(req.body?.approval_threshold??"0","Approval threshold",true),procurementAmount=amount(req.body?.procurement_amount_threshold??"0","Procurement amount threshold",true),variancePercent=amount(req.body?.procurement_variance_threshold_percent??"0","Procurement variance threshold",true),approvers=Array.isArray(req.body?.approver_user_ids)?req.body.approver_user_ids:[];if(!/^[A-Z]{3}$/.test(currency)||approvers.some(id=>!UUID.test(id))||Number(variancePercent)>10000)throw new OpError("Currency, thresholds or approver IDs are invalid.");if(approvers.length){const v=await getDatabasePool().query(`SELECT COUNT(*)::int AS count FROM public.business_members WHERE business_id=$1 AND user_id=ANY($2::uuid[]) AND membership_status='active'`,[businessId,approvers]);if(v.rows[0].count!==new Set(approvers).size)throw new OpError("Every approver must be an active business member.");}const r=await getDatabasePool().query(`INSERT INTO public.business_approval_policies(business_id,enabled,currency_code,approval_threshold,approver_user_ids,require_approval_for_all_errands,procurement_amount_threshold,procurement_variance_threshold_percent,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(business_id) DO UPDATE SET enabled=EXCLUDED.enabled,currency_code=EXCLUDED.currency_code,approval_threshold=EXCLUDED.approval_threshold,approver_user_ids=EXCLUDED.approver_user_ids,require_approval_for_all_errands=EXCLUDED.require_approval_for_all_errands,procurement_amount_threshold=EXCLUDED.procurement_amount_threshold,procurement_variance_threshold_percent=EXCLUDED.procurement_variance_threshold_percent,updated_at=NOW() RETURNING *`,[businessId,req.body?.enabled!==false,currency,threshold,approvers,req.body?.require_approval_for_all_errands===true,procurementAmount,variancePercent,userId]);return res.json({success:true,data:{policy:r.rows[0]}});}catch(e){return fail(res,e);}}
export async function createBusinessApprovalRequest(req,res){try{const{businessId,userId}=ctx(req),amt=amount(req.body?.amount,"Approval amount"),currency=String(req.body?.currency_code||"NGN").toUpperCase(),errandId=req.body?.errand_id||null;if(!/^[A-Z]{3}$/.test(currency)||(errandId&&!UUID.test(errandId)))throw new OpError("Currency or errand ID is invalid.");if(errandId){const e=await getDatabasePool().query(`SELECT id FROM public.erands WHERE id=$1 AND business_id=$2 AND deleted_at IS NULL`,[errandId,businessId]);if(!e.rowCount)throw new OpError("The errand does not belong to this business.",404);}if(errandId){const dup=await getDatabasePool().query(`SELECT * FROM public.business_approval_requests WHERE business_id=$1 AND errand_id=$2 AND status IN ('pending','approved') ORDER BY created_at DESC LIMIT 1`,[businessId,errandId]);if(dup.rowCount)return res.status(200).json({success:true,data:{request:dup.rows[0],created:false}});}const r=await getDatabasePool().query(`INSERT INTO public.business_approval_requests(business_id,errand_id,requested_by,amount,currency_code,reason) VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,[businessId,errandId,userId,amt,currency,textValue(req.body?.reason,1000)]);notifyApprovalRequested({businessId,requestId:r.rows[0].id,requesterId:userId,amount:amt,currency});return res.status(201).json({success:true,data:{request:r.rows[0]}});}catch(e){return fail(res,e);}}
export async function listBusinessApprovalRequests(req,res){try{const{businessId}=requirePerm(req,"manage_approvals");const r=await getDatabasePool().query(`SELECT a.*,p.display_name,p.first_name,p.last_name FROM public.business_approval_requests a JOIN public.profiles p ON p.id=a.requested_by WHERE a.business_id=$1 ORDER BY a.created_at DESC LIMIT 200`,[businessId]);return res.json({success:true,data:{requests:r.rows}});}catch(e){return fail(res,e);}}
export async function reviewBusinessApprovalRequest(req,res){try{const{businessId,userId}=requirePerm(req,"manage_approvals"),id=String(req.params.requestId||""),decision=String(req.body?.decision||"").toLowerCase();if(!UUID.test(id)||!["approved","rejected"].includes(decision))throw new OpError("A valid request and decision are required.");const r=await getDatabasePool().query(`UPDATE public.business_approval_requests SET status=$3,reviewed_by=$4,reviewed_at=NOW(),review_note=$5,updated_at=NOW() WHERE id=$1 AND business_id=$2 AND status='pending'
        AND (NOT EXISTS (SELECT 1 FROM public.business_approval_policies ap WHERE ap.business_id=$2 AND cardinality(ap.approver_user_ids)>0)
          OR EXISTS (SELECT 1 FROM public.business_approval_policies ap WHERE ap.business_id=$2 AND $4::uuid=ANY(ap.approver_user_ids)))
        RETURNING *`,[id,businessId,decision,userId,textValue(req.body?.review_note,1000)]);if(!r.rowCount)throw new OpError("Approval request not pending or not found.",404);if(decision==="approved"&&r.rows[0].errand_id){await getDatabasePool().query(`UPDATE public.business_approval_requests SET status='cancelled',updated_at=NOW() WHERE business_id=$1 AND errand_id=$2 AND id<>$3 AND status IN ('pending','approved')`,[businessId,r.rows[0].errand_id,r.rows[0].id]);}notifyApprovalDecision({requesterId:r.rows[0].requested_by,requestId:r.rows[0].id,businessId,decision,note:r.rows[0].review_note});return res.json({success:true,data:{request:r.rows[0]}});}catch(e){return fail(res,e);}}

export async function getBusinessFinanceSummary(req,res){
  try {
    const {businessId}=requirePerm(req,"view_reports");
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const offset = (page - 1) * limit;
    const pool=getDatabasePool();
    const [summary,transactions,count,categories]=await Promise.all([
      pool.query(`SELECT p.currency_code,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status='confirmed'),0)::text AS confirmed_total,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status='pending'),0)::text AS pending_total,
        COUNT(*) FILTER (WHERE p.status='confirmed')::int AS confirmed_count,
        COUNT(*) FILTER (WHERE p.status='pending')::int AS pending_count,
        COUNT(*)::int AS transaction_count
        FROM public.erand_payments p JOIN public.erands e ON e.id=p.erand_id
        WHERE e.business_id=$1 GROUP BY p.currency_code ORDER BY p.currency_code`,[businessId]),
      pool.query(`SELECT p.id,p.erand_id,p.payer_id,p.amount::text,p.currency_code,p.status,
        p.provider_reference,p.created_at,e.reference_code,e.title,e.category,
        COALESCE(NULLIF(pr.display_name,''),NULLIF(CONCAT_WS(' ',pr.first_name,pr.last_name),''),pr.email,'Business member') AS payer_name
        FROM public.erand_payments p JOIN public.erands e ON e.id=p.erand_id
        LEFT JOIN public.profiles pr ON pr.id=p.payer_id
        WHERE e.business_id=$1 ORDER BY p.created_at DESC LIMIT $2 OFFSET $3`,[businessId,limit,offset]),
      pool.query(`SELECT COUNT(*)::int AS total FROM public.erand_payments p JOIN public.erands e ON e.id=p.erand_id WHERE e.business_id=$1`,[businessId]),
      pool.query(`SELECT e.category,p.currency_code,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status='confirmed'),0)::text AS confirmed_total,
        COALESCE(SUM(p.amount) FILTER (WHERE p.status='pending'),0)::text AS pending_total,
        COUNT(DISTINCT e.id)::int AS errands_count
        FROM public.erands e LEFT JOIN public.erand_payments p ON p.erand_id=e.id
        WHERE e.business_id=$1 AND p.id IS NOT NULL GROUP BY e.category,p.currency_code ORDER BY e.category,p.currency_code`,[businessId])
    ]);
    const total = count.rows[0]?.total || 0;
    return res.json({success:true,data:{summary:summary.rows,transactions:transactions.rows,categories:categories.rows,pagination:{page,limit,total,totalPages:Math.max(1,Math.ceil(total/limit))}}});
  } catch(e) { return fail(res,e); }
}

export async function listBusinessMemberSpendingLimits(req,res){
  try {
    const {businessId}=requirePerm(req,"manage_budgets");
    const result=await getDatabasePool().query(`SELECT l.*,p.display_name,p.first_name,p.last_name,p.email
      FROM public.business_member_spending_limits l
      JOIN public.profiles p ON p.id=l.user_id
      WHERE l.business_id=$1
      ORDER BY COALESCE(NULLIF(p.display_name,''),p.email),l.currency_code`,[businessId]);
    return res.json({success:true,data:{limits:result.rows}});
  } catch(e) { return fail(res,e); }
}


export async function getBusinessWallet(req,res){
  try{
    const access=requirePerm(req,"manage_business");
    if(!["owner","admin"].includes(access.membership.membership_role))throw new OpError("Only business owners and administrators can view the business wallet.",403);
    const{businessId}=access,db=getDatabasePool();
    const page=Math.max(1,Number.parseInt(req.query?.page,10)||1);
    const limit=Math.min(100,Math.max(1,Number.parseInt(req.query?.limit,10)||20));
    const offset=(page-1)*limit;
    const owner=await db.query(`SELECT created_by FROM public.businesses WHERE id=$1`,[businessId]);
    if(!owner.rowCount)throw new OpError("Business not found.",404);
    await db.query(`INSERT INTO public.wallets(profile_id,business_id,currency_code)
      SELECT $2,$1,currency_code FROM unnest(ARRAY['USD','NGN','GBP','EUR']::varchar[]) AS c(currency_code)
      ON CONFLICT (business_id,currency_code) WHERE business_id IS NOT NULL DO NOTHING`,[businessId,owner.rows[0].created_by]);
    const [wallets,transactions,count]=await Promise.all([
      db.query(`SELECT id,currency_code,available_balance,pending_balance,reserved_balance,status,created_at,updated_at
        FROM public.wallets WHERE business_id=$1 ORDER BY currency_code`,[businessId]),
      db.query(`SELECT t.id,t.reference,t.type,t.amount_minor,t.currency_code,t.status,t.description,t.related_erand_id,t.created_at,t.completed_at
        FROM public.wallet_transactions t JOIN public.wallets w ON w.id=t.wallet_id
        WHERE w.business_id=$1 ORDER BY t.created_at DESC LIMIT $2 OFFSET $3`,[businessId,limit,offset]),
      db.query(`SELECT COUNT(*)::int AS total FROM public.wallet_transactions t JOIN public.wallets w ON w.id=t.wallet_id WHERE w.business_id=$1`,[businessId]),
    ]);
    const total=count.rows[0]?.total||0;
    return res.json({success:true,data:{wallets:wallets.rows,transactions:transactions.rows,pagination:{page,limit,total,totalPages:Math.max(1,Math.ceil(total/limit))}}});
  }catch(e){return fail(res,e);}
}

export async function initializeBusinessWalletDeposit(req,res){
  try{
    const access=requirePerm(req,"manage_business");
    if(!["owner","admin"].includes(access.membership.membership_role))throw new OpError("Only business owners and administrators can fund the business wallet.",403);
    const{businessId,userId}=access,raw=String(req.body?.amount??"").trim();
    if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(raw)||Number(raw)<=0)throw new OpError("Enter a valid deposit amount.");
    const currency=String(req.body?.currency_code||"NGN").toUpperCase();
    if(currency!=="NGN")throw new OpError("Business wallet card deposits are currently available in NGN only.");
    const db=getDatabasePool(),profile=await db.query(`SELECT email FROM public.profiles WHERE id=$1`,[userId]);
    const email=profile.rows[0]?.email||req.user?.email;
    if(!email)throw new OpError("Add an email address to your account before funding the business wallet.");
    const amountMinor=Math.round(Number(raw)*100);
    if(!Number.isSafeInteger(amountMinor)||amountMinor<=0)throw new OpError("The deposit amount is invalid.");
    const owner=await db.query(`SELECT created_by FROM public.businesses WHERE id=$1`,[businessId]);
    if(!owner.rowCount)throw new OpError("Business not found.",404);
    const walletResult=await db.query(`INSERT INTO public.wallets(profile_id,business_id,currency_code)
      VALUES($2,$1,$3) ON CONFLICT (business_id,currency_code) WHERE business_id IS NOT NULL
      DO UPDATE SET updated_at=NOW() RETURNING id,profile_id,currency_code,status`,[businessId,owner.rows[0].created_by,currency]);
    const wallet=walletResult.rows[0];
    if(wallet.status!=="active")throw new OpError("The business wallet is not active and cannot receive deposits.",409);
    const reference=`ERBIZ-${Date.now()}-${randomBytes(5).toString("hex").toUpperCase()}`;
    const inserted=await db.query(`INSERT INTO public.wallet_transactions(wallet_id,reference,idempotency_key,type,amount_minor,currency_code,status,description,payment_provider,provider_reference,metadata)
      VALUES($1,$2,$3,'deposit',$4,$5,'pending','Business wallet funding','paystack',$2,$6::jsonb)
      RETURNING id,reference,amount_minor,currency_code,status`,[wallet.id,reference,req.get("Idempotency-Key")||reference,amountMinor,currency,JSON.stringify({business_id:businessId,initiated_by:userId,wallet_owner_type:"business"})]);
    try{
      const checkout=await initializePaystackTransaction({email,amount:Number(raw),currency,reference,metadata:{type:"business_wallet_deposit",business_id:businessId,wallet_transaction_id:inserted.rows[0].id},callbackUrl:process.env.FRONTEND_URL?`${String(process.env.FRONTEND_URL).replace(/\/$/,"")}/business/finance?business_wallet_reference=${encodeURIComponent(reference)}`:undefined});
      await db.query(`UPDATE public.wallet_transactions SET metadata=metadata||$2::jsonb,updated_at=NOW() WHERE id=$1`,[inserted.rows[0].id,JSON.stringify({authorization_url:checkout.authorizationUrl,access_code:checkout.accessCode})]);
      return res.status(201).json({success:true,message:"Continue to Paystack to fund your business wallet.",data:{reference,authorizationUrl:checkout.authorizationUrl,accessCode:checkout.accessCode,transaction:inserted.rows[0]}});
    }catch(error){await db.query(`UPDATE public.wallet_transactions SET status='failed',updated_at=NOW() WHERE id=$1`,[inserted.rows[0].id]);throw error;}
  }catch(e){return fail(res,e);}
}

export async function verifyBusinessWalletDeposit(req,res){
  let access;
  try{access=requirePerm(req,"manage_business");if(!["owner","admin"].includes(access.membership.membership_role))throw new OpError("Only business owners and administrators can verify wallet deposits.",403);}
  catch(e){return fail(res,e);}
  const{businessId}=access,reference=String(req.body?.reference||req.query?.reference||"").trim();
  if(!reference)return res.status(400).json({success:false,message:"A payment reference is required."});
  const c=await getDatabasePool().connect();
  try{
    await c.query("BEGIN");
    const r=await c.query(`SELECT t.*,w.business_id,w.profile_id,w.status AS wallet_status,w.currency_code AS wallet_currency
      FROM public.wallet_transactions t JOIN public.wallets w ON w.id=t.wallet_id
      WHERE t.reference=$1 AND w.business_id=$2 FOR UPDATE OF t,w`,[reference,businessId]);
    const tx=r.rows[0];
    if(!tx)throw new OpError("Business wallet deposit not found.",404);
    if(tx.status==="successful"){await c.query("COMMIT");return res.json({success:true,message:"This business wallet deposit is already confirmed.",data:{status:"successful"}});}
    if(tx.status!=="pending"||tx.type!=="deposit"||tx.wallet_status!=="active")throw new OpError("This deposit is no longer pending or the wallet is unavailable.",409);
    const provider=await verifyPaystackTransaction(reference);
    if(provider.status!=="success"||provider.reference!==reference||String(provider.currency).toUpperCase()!==tx.currency_code||Number(provider.amount)!==Number(tx.amount_minor))throw new OpError("Paystack's verified amount, currency or reference does not match this deposit.",409);
    const wallet={id:tx.wallet_id,profile_id:tx.profile_id,currency_code:tx.currency_code};
    const walletAccount=await ensureWalletFinancialAccount(c,wallet);
    const clearing=await ensureSystemAccount(c,{code:`PAYSTACK_CLEARING_${tx.currency_code}`,name:`Paystack payment clearing (${tx.currency_code})`,type:"payment_clearing",currency:tx.currency_code});
    await c.query(`UPDATE public.wallets SET available_balance=available_balance+$2::bigint,updated_at=NOW() WHERE id=$1`,[tx.wallet_id,tx.amount_minor]);
    await insertLedgerPair(c,{transactionId:tx.id,currency:tx.currency_code,debitAccountId:clearing.id,creditAccountId:walletAccount.id,amountMinor:tx.amount_minor,description:"Verified Paystack business wallet deposit"});
    await c.query(`UPDATE public.wallet_transactions SET status='successful',completed_at=NOW(),updated_at=NOW(),metadata=metadata||$2::jsonb WHERE id=$1`,[tx.id,JSON.stringify({paystack_transaction_id:provider.id??null,paid_at:provider.paid_at??null,channel:provider.channel??null})]);
    await c.query("COMMIT");
    return res.json({success:true,message:"Business wallet funded successfully.",data:{status:"successful",reference}});
  }catch(e){await c.query("ROLLBACK").catch(()=>{});return fail(res,e);}finally{c.release();}
}


function reportDate(value, label, fallback = null) {
  if (value === undefined || value === null || value === "") return fallback;
  const text = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new OpError(`${label} must be a valid date.`);
  const date = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) throw new OpError(`${label} must be a valid date.`);
  return text;
}

/**
 * Procurement reporting is derived from existing errand item, accepted offer,
 * business supplier-directory and business budget records.
 */

export async function listBusinessSuppliers(req,res){
  try { const {businessId}=ctx(req); const r=await getDatabasePool().query(`SELECT supplier_directory FROM public.businesses WHERE id=$1`,[businessId]); if(!r.rowCount)throw new OpError("Business not found.",404); const suppliers=Array.isArray(r.rows[0].supplier_directory)?r.rows[0].supplier_directory:[]; return res.json({success:true,data:{suppliers}}); } catch(e){return fail(res,e);}
}

export async function saveBusinessSupplier(req,res){
  const client=await getDatabasePool().connect();
  try {
    const {businessId,userId}=requirePerm(req,"manage_business");
    const id=req.body?.id?String(req.body.id):null;
    const name=textValue(req.body?.name,180);
    if(!name)throw new OpError("Supplier name is required.");
    const status=String(req.body?.status||"active").toLowerCase(); if(!["active","inactive"].includes(status))throw new OpError("Supplier status is invalid.");
    const supplier={id:id||randomUUID(),name,contact_name:textValue(req.body?.contact_name,120),phone:textValue(req.body?.phone,40),email:textValue(req.body?.email,180),address:textValue(req.body?.address,300),notes:textValue(req.body?.notes,1000),status,updated_at:new Date().toISOString()};
    await client.query("BEGIN"); const row=await client.query(`SELECT supplier_directory FROM public.businesses WHERE id=$1 FOR UPDATE`,[businessId]); if(!row.rowCount)throw new OpError("Business not found.",404);
    const list=Array.isArray(row.rows[0].supplier_directory)?row.rows[0].supplier_directory:[];
    const index=list.findIndex(x=>x.id===supplier.id || String(x.name||"").trim().toLowerCase()===name.toLowerCase());
    if(index>=0){supplier.id=list[index].id; supplier.created_at=list[index].created_at||supplier.updated_at; list[index]={...list[index],...supplier};} else {supplier.created_at=supplier.updated_at;list.push(supplier);}
    if(list.length>500)throw new OpError("A business can keep up to 500 suppliers.",409);
    await client.query(`UPDATE public.businesses SET supplier_directory=$2::jsonb WHERE id=$1`,[businessId,JSON.stringify(list)]);
    await client.query(`INSERT INTO public.audit_logs(event_category,actor_id,action,entity_type,entity_id,after_data,metadata) VALUES('procurement',$1::uuid,$2,'business_supplier',$3,$4::jsonb,$5::jsonb)`,[userId,index>=0?"supplier_updated":"supplier_created",supplier.id,JSON.stringify(supplier),JSON.stringify({business_id:businessId})]);
    await client.query("COMMIT"); return res.status(index>=0?200:201).json({success:true,data:{supplier}});
  } catch(e){try{await client.query("ROLLBACK")}catch{} return fail(res,e);} finally{client.release();}
}

export async function setBusinessSupplierStatus(req,res){
  const client=await getDatabasePool().connect();
  try { const {businessId,userId}=requirePerm(req,"manage_business"); const id=String(req.params.supplierId||""); if(!UUID.test(id))throw new OpError("Supplier ID is invalid."); const status=String(req.body?.status||"").toLowerCase();if(!["active","inactive"].includes(status))throw new OpError("Supplier status is invalid."); await client.query("BEGIN");const row=await client.query(`SELECT supplier_directory FROM public.businesses WHERE id=$1 FOR UPDATE`,[businessId]);if(!row.rowCount)throw new OpError("Business not found.",404);const list=Array.isArray(row.rows[0].supplier_directory)?row.rows[0].supplier_directory:[];const supplier=list.find(x=>x.id===id);if(!supplier)throw new OpError("Supplier not found.",404);supplier.status=status;supplier.updated_at=new Date().toISOString();await client.query(`UPDATE public.businesses SET supplier_directory=$2::jsonb WHERE id=$1`,[businessId,JSON.stringify(list)]);await client.query(`INSERT INTO public.audit_logs(event_category,actor_id,action,entity_type,entity_id,after_data,metadata) VALUES('procurement',$1::uuid,'supplier_status_changed','business_supplier',$2,$3::jsonb,$4::jsonb)`,[userId,id,JSON.stringify({status}),JSON.stringify({business_id:businessId})]);await client.query("COMMIT");return res.json({success:true,data:{supplier}}); }catch(e){try{await client.query("ROLLBACK")}catch{}return fail(res,e);}finally{client.release();}
}

export async function getBusinessProcurementReport(req, res) {
  try {
    const { businessId } = requirePerm(req, "view_reports");
    const from = reportDate(req.query?.from, "Start date");
    const to = reportDate(req.query?.to, "End date");
    const currency = req.query?.currency ? String(req.query.currency).trim().toUpperCase() : null;
    const itemsPage = Math.max(1, Number.parseInt(req.query?.items_page, 10) || 1);
    const itemsLimit = Math.min(100, Math.max(1, Number.parseInt(req.query?.items_limit, 10) || 50));
    const itemsOffset = (itemsPage - 1) * itemsLimit;
    if (currency && !/^[A-Z]{3}$/.test(currency)) throw new OpError("Currency filter is invalid.");
    if (from && to && from > to) throw new OpError("Start date must be before the end date.");
    if (from && to && (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) > 366 * 86400000) {
      throw new OpError("Choose a reporting period of 12 months or less.");
    }

    const pool = getDatabasePool();
    const params = [businessId, from, to, currency];
    const dateFilter = `($2::date IS NULL OR i.procurement_submitted_at >= $2::date)
      AND ($3::date IS NULL OR i.procurement_submitted_at < ($3::date + INTERVAL '1 day'))
      AND ($4::text IS NULL OR e.currency_code = $4::text)`;

    if (String(req.query?.items_only || "").toLowerCase() === "true") {
      const [rows, count] = await Promise.all([
        pool.query(`SELECT i.id AS item_id,e.id AS errand_id,e.reference_code,e.title AS errand_title,e.category,e.currency_code,
          i.item_name,i.unit,i.supplier_id,i.supplier_name_snapshot AS supplier_name,i.quantity::text AS estimated_quantity,
          COALESCE(oi.proposed_quantity,i.quantity)::text AS agreed_quantity,i.actual_quantity::text AS actual_quantity,
          i.estimated_unit_price::text AS estimated_unit_price,oi.proposed_unit_price::text AS accepted_unit_price,
          i.actual_unit_price::text AS actual_unit_price,(i.actual_quantity*i.actual_unit_price)::text AS actual_total,
          (COALESCE(oi.proposed_quantity,i.quantity)*COALESCE(oi.proposed_unit_price,i.estimated_unit_price))::text AS agreed_total,
          ((i.actual_quantity*i.actual_unit_price)-(COALESCE(oi.proposed_quantity,i.quantity)*COALESCE(oi.proposed_unit_price,i.estimated_unit_price)))::text AS variance_amount,
          CASE WHEN COALESCE(oi.proposed_quantity,i.quantity)*COALESCE(oi.proposed_unit_price,i.estimated_unit_price)>0
            THEN ROUND((((i.actual_quantity*i.actual_unit_price)-(COALESCE(oi.proposed_quantity,i.quantity)*COALESCE(oi.proposed_unit_price,i.estimated_unit_price))) /
              (COALESCE(oi.proposed_quantity,i.quantity)*COALESCE(oi.proposed_unit_price,i.estimated_unit_price)))*100,2)::text ELSE NULL END AS variance_percent,
          i.procurement_status,i.procurement_submitted_at
        FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
        LEFT JOIN public.erand_offer_items oi ON oi.offer_id=e.accepted_offer_id AND oi.erand_item_id=i.id
        WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
          AND i.procurement_status IN ('submitted','approved','disputed') AND i.actual_unit_price IS NOT NULL
          AND ${dateFilter}
        ORDER BY i.procurement_submitted_at DESC NULLS LAST LIMIT $5 OFFSET $6`, [...params,itemsLimit,itemsOffset]),
        pool.query(`SELECT COUNT(*)::int AS total FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
          WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
            AND i.procurement_status IN ('submitted','approved','disputed') AND i.actual_unit_price IS NOT NULL AND ${dateFilter}`, params),
      ]);
      const total=count.rows[0]?.total||0;
      return res.json({success:true,data:{items:rows.rows,item_pagination:{page:itemsPage,limit:itemsLimit,total,totalPages:Math.max(1,Math.ceil(total/itemsLimit))}}});
    }

    const [summary, categories, items, itemsCount, priceHistory, budgets, suppliers] = await Promise.all([
      pool.query(`WITH procurement AS (
        SELECT e.currency_code,
          (COALESCE(i.actual_quantity, i.quantity) * i.actual_unit_price)::numeric(18,2) AS actual_total,
          (COALESCE(oi.proposed_quantity, i.quantity) * COALESCE(oi.proposed_unit_price, i.estimated_unit_price))::numeric(18,2) AS agreed_total,
          i.procurement_status
        FROM public.erand_items i
        JOIN public.erands e ON e.id = i.erand_id
        LEFT JOIN public.erand_offer_items oi ON oi.offer_id = e.accepted_offer_id AND oi.erand_item_id = i.id
        WHERE e.business_id = $1 AND e.deleted_at IS NULL AND i.is_current = TRUE
          AND i.procurement_status IN ('submitted','approved','disputed')
          AND i.actual_unit_price IS NOT NULL AND ${dateFilter}
      )
      SELECT currency_code,
        COALESCE(SUM(actual_total),0)::text AS actual_spend,
        COALESCE(SUM(agreed_total),0)::text AS agreed_cost,
        COALESCE(SUM(actual_total - agreed_total),0)::text AS variance_amount,
        COUNT(*)::int AS items_reported,
        COUNT(*) FILTER (WHERE procurement_status='approved')::int AS approved_items,
        COUNT(*) FILTER (WHERE procurement_status='disputed')::int AS disputed_items
      FROM procurement GROUP BY currency_code ORDER BY currency_code`, params),
      pool.query(`SELECT e.category,e.currency_code,
        COALESCE(SUM(i.actual_quantity * i.actual_unit_price),0)::text AS actual_spend,
        COALESCE(SUM(COALESCE(oi.proposed_quantity,i.quantity) * COALESCE(oi.proposed_unit_price,i.estimated_unit_price)),0)::text AS agreed_cost,
        COALESCE(SUM((i.actual_quantity * i.actual_unit_price) - (COALESCE(oi.proposed_quantity,i.quantity) * COALESCE(oi.proposed_unit_price,i.estimated_unit_price))),0)::text AS variance_amount,
        COUNT(*)::int AS items_reported,
        COUNT(DISTINCT e.id)::int AS errands_count
      FROM public.erand_items i
      JOIN public.erands e ON e.id=i.erand_id
      LEFT JOIN public.erand_offer_items oi ON oi.offer_id=e.accepted_offer_id AND oi.erand_item_id=i.id
      WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
        AND i.procurement_status IN ('submitted','approved','disputed') AND i.actual_unit_price IS NOT NULL
        AND ${dateFilter}
      GROUP BY e.category,e.currency_code ORDER BY e.category,e.currency_code`, params),
      pool.query(`SELECT i.id AS item_id,e.id AS errand_id,e.reference_code,e.title AS errand_title,e.category,e.currency_code,
        i.item_name,i.unit,i.supplier_id,i.supplier_name_snapshot AS supplier_name,i.quantity::text AS estimated_quantity,
        COALESCE(oi.proposed_quantity,i.quantity)::text AS agreed_quantity,
        i.actual_quantity::text AS actual_quantity,
        i.estimated_unit_price::text AS estimated_unit_price,
        oi.proposed_unit_price::text AS accepted_unit_price,
        i.actual_unit_price::text AS actual_unit_price,
        (i.actual_quantity * i.actual_unit_price)::text AS actual_total,
        (COALESCE(oi.proposed_quantity,i.quantity) * COALESCE(oi.proposed_unit_price,i.estimated_unit_price))::text AS agreed_total,
        ((i.actual_quantity * i.actual_unit_price) - (COALESCE(oi.proposed_quantity,i.quantity) * COALESCE(oi.proposed_unit_price,i.estimated_unit_price)))::text AS variance_amount,
        CASE WHEN COALESCE(oi.proposed_quantity,i.quantity) * COALESCE(oi.proposed_unit_price,i.estimated_unit_price) > 0
          THEN ROUND((((i.actual_quantity * i.actual_unit_price) - (COALESCE(oi.proposed_quantity,i.quantity) * COALESCE(oi.proposed_unit_price,i.estimated_unit_price))) /
            (COALESCE(oi.proposed_quantity,i.quantity) * COALESCE(oi.proposed_unit_price,i.estimated_unit_price))) * 100,2)::text
          ELSE NULL END AS variance_percent,
        i.procurement_status,i.procurement_submitted_at
      FROM public.erand_items i
      JOIN public.erands e ON e.id=i.erand_id
      LEFT JOIN public.erand_offer_items oi ON oi.offer_id=e.accepted_offer_id AND oi.erand_item_id=i.id
      WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
        AND i.procurement_status IN ('submitted','approved','disputed') AND i.actual_unit_price IS NOT NULL
        AND ${dateFilter}
      ORDER BY i.procurement_submitted_at DESC NULLS LAST LIMIT $5 OFFSET $6`, [...params, itemsLimit, itemsOffset]),
      pool.query(`SELECT COUNT(*)::int AS total
        FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
        WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
          AND i.procurement_status IN ('submitted','approved','disputed') AND i.actual_unit_price IS NOT NULL
          AND ${dateFilter}`, params),
      pool.query(`WITH ranked AS (
        SELECT i.item_name,i.unit,e.currency_code,i.actual_unit_price::text AS actual_unit_price,
          i.actual_quantity::text AS actual_quantity,e.reference_code,e.title AS errand_title,
          i.procurement_submitted_at,
          ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(i.item_name)),LOWER(TRIM(i.unit)),e.currency_code
            ORDER BY i.procurement_submitted_at DESC NULLS LAST,i.updated_at DESC) AS position
        FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
        WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
          AND i.procurement_status IN ('submitted','approved') AND i.actual_unit_price IS NOT NULL
          AND ($2::date IS NULL OR i.procurement_submitted_at >= $2::date)
          AND ($3::date IS NULL OR i.procurement_submitted_at < ($3::date + INTERVAL '1 day'))
          AND ($4::text IS NULL OR e.currency_code=$4::text)
      ) SELECT item_name,unit,currency_code,actual_unit_price,actual_quantity,reference_code,errand_title,procurement_submitted_at
        FROM ranked WHERE position <= 5 ORDER BY LOWER(item_name),currency_code,procurement_submitted_at DESC`, params),
      pool.query(`SELECT i.supplier_id, i.supplier_name_snapshot AS supplier_name, e.currency_code,
        COALESCE(SUM(i.actual_quantity*i.actual_unit_price),0)::text AS actual_spend,
        COUNT(*)::int AS items_count, COUNT(DISTINCT e.id)::int AS errands_count,
        MAX(i.procurement_submitted_at) AS last_purchase_at
      FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
      WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
        AND i.procurement_status IN ('submitted','approved') AND i.actual_unit_price IS NOT NULL
        AND i.supplier_name_snapshot IS NOT NULL AND ${dateFilter}
      GROUP BY i.supplier_id,i.supplier_name_snapshot,e.currency_code
      ORDER BY i.supplier_name_snapshot,e.currency_code`, params),
      pool.query(`SELECT b.id,b.name,b.description,b.amount_limit::text,b.currency_code,b.period,b.starts_at,b.ends_at,
        COALESCE(SUM(o.proposed_total),0)::text AS committed_amount,
        COUNT(DISTINCT e.id)::int AS errands_count
      FROM public.business_budgets b
      LEFT JOIN public.erands e ON e.business_id=b.business_id AND e.currency_code=b.currency_code
        AND e.status NOT IN ('draft','cancelled','expired')
        AND e.accepted_offer_id IS NOT NULL
        AND e.created_at >= GREATEST(b.starts_at,CASE b.period
          WHEN 'weekly' THEN date_trunc('week',NOW()) WHEN 'monthly' THEN date_trunc('month',NOW())
          WHEN 'quarterly' THEN date_trunc('quarter',NOW()) WHEN 'yearly' THEN date_trunc('year',NOW())
          ELSE b.starts_at END)
        AND (b.ends_at IS NULL OR e.created_at < b.ends_at)
      LEFT JOIN public.erand_offers o ON o.id=e.accepted_offer_id AND o.erand_id=e.id
      WHERE b.business_id=$1 AND b.is_active=TRUE AND b.starts_at<=NOW()
        AND (b.ends_at IS NULL OR b.ends_at>NOW())
        AND ($2::text IS NULL OR b.currency_code=$2::text)
      GROUP BY b.id ORDER BY b.currency_code,b.name`, [businessId, currency]),
    ]);

    const [supplierPerformance, supplierPriceComparisons] = await Promise.all([
      pool.query(`SELECT i.supplier_id, i.supplier_name_snapshot AS supplier_name, e.currency_code,
        COUNT(*)::int AS submitted_items,
        COUNT(*) FILTER (WHERE i.procurement_status='approved')::int AS approved_items,
        COUNT(*) FILTER (WHERE i.procurement_status='disputed')::int AS disputed_items,
        COUNT(DISTINCT e.id)::int AS errands_count,
        COALESCE(SUM(i.actual_quantity*i.actual_unit_price),0)::text AS recorded_spend,
        CASE WHEN COUNT(*) FILTER (WHERE i.procurement_status IN ('approved','disputed')) > 0
          THEN ROUND(100.0*COUNT(*) FILTER (WHERE i.procurement_status='approved') / COUNT(*) FILTER (WHERE i.procurement_status IN ('approved','disputed')),2)::text
          ELSE NULL END AS approval_rate_percent,
        CASE WHEN COUNT(*) FILTER (WHERE i.procurement_status IN ('approved','disputed')) > 0
          THEN ROUND(100.0*COUNT(*) FILTER (WHERE i.procurement_status='disputed') / COUNT(*) FILTER (WHERE i.procurement_status IN ('approved','disputed')),2)::text
          ELSE NULL END AS dispute_rate_percent,
        MAX(i.procurement_submitted_at) AS last_purchase_at
      FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
      WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
        AND i.procurement_status IN ('submitted','approved','disputed') AND i.actual_unit_price IS NOT NULL
        AND i.supplier_name_snapshot IS NOT NULL AND ${dateFilter}
      GROUP BY i.supplier_id,i.supplier_name_snapshot,e.currency_code
      ORDER BY disputed_items DESC,submitted_items DESC,i.supplier_name_snapshot`, params),
      pool.query(`WITH supplier_prices AS (
        SELECT LOWER(TRIM(i.item_name)) AS item_key,LOWER(TRIM(i.unit)) AS unit_key,
          i.item_name,i.unit,e.currency_code,i.supplier_id,i.supplier_name_snapshot AS supplier_name,
          AVG(i.actual_unit_price)::numeric(14,2) AS average_unit_price,
          MIN(i.actual_unit_price)::numeric(14,2) AS lowest_unit_price,
          MAX(i.actual_unit_price)::numeric(14,2) AS highest_unit_price,
          COUNT(*)::int AS purchase_count
        FROM public.erand_items i JOIN public.erands e ON e.id=i.erand_id
        WHERE e.business_id=$1 AND e.deleted_at IS NULL AND i.is_current=TRUE
          AND i.procurement_status IN ('submitted','approved') AND i.actual_unit_price IS NOT NULL
          AND i.supplier_name_snapshot IS NOT NULL AND ${dateFilter}
        GROUP BY LOWER(TRIM(i.item_name)),LOWER(TRIM(i.unit)),i.item_name,i.unit,e.currency_code,i.supplier_id,i.supplier_name_snapshot
      ), ranked AS (
        SELECT *,COUNT(*) OVER (PARTITION BY item_key,unit_key,currency_code)::int AS suppliers_compared FROM supplier_prices
      ) SELECT item_name,unit,currency_code,supplier_id,supplier_name,average_unit_price::text,lowest_unit_price::text,highest_unit_price::text,purchase_count,suppliers_compared
        FROM ranked WHERE suppliers_compared>1 ORDER BY item_name,currency_code,average_unit_price LIMIT 500`, params),
    ]);

    return res.json({ success: true, data: {
      filters: { from, to, currency },
      summary: summary.rows,
      categories: categories.rows,
      items: items.rows,
      item_pagination: { page: itemsPage, limit: itemsLimit, total: itemsCount.rows[0]?.total || 0, totalPages: Math.max(1, Math.ceil((itemsCount.rows[0]?.total || 0) / itemsLimit)) },
      price_history: priceHistory.rows,
      budgets: budgets.rows,
      supplier_reporting_available: true,
      suppliers: suppliers.rows,
      supplier_performance: supplierPerformance.rows,
      supplier_price_comparisons: supplierPriceComparisons.rows,
    } });
  } catch (e) { return fail(res, e); }
}

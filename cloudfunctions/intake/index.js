const crypto = require('crypto');
const cloud = require('wx-server-sdk');
const tcb = require('@cloudbase/node-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
let database = null;

function requestIdOf(context) { return (context && (context.request_id || context.requestId || context.requestID)) || crypto.randomUUID(); }
function failure(code, message, requestId) { return { ok: false, error: { code, message, requestId } }; }
function getDatabase() { if (database) return database; const envId=process.env.PARALEGAL_CLOUDBASE_ENV_ID; const apiKey=process.env.PARALEGAL_CLOUDBASE_API_KEY; if(!envId||!apiKey)return null; database=tcb.init({env:envId,accessKey:apiKey}).rdb(); return database; }
async function callRpc(name,args){const db=getDatabase();if(!db)return{ok:false,errorCode:'CONFIGURATION_ERROR'};const{data,error}=await db.rpc(name,args);if(error)return{ok:false,errorCode:'INTERNAL_ERROR'};return Array.isArray(data)?data[0]:data;}
function mapFailure(result,requestId){if(!result||result.ok)return null;const messages={ENTRY_UNAVAILABLE:'该律师入口已失效',INTAKE_UNAVAILABLE:'该律师当前暂停接收此类咨询',PROFILE_NOT_FOUND:'律师资料尚未完成',FORBIDDEN:'无权操作该咨询草稿',INVALID_INPUT:'咨询信息不完整',CONFLICT:'该咨询已提交，请勿重复操作',CONFIGURATION_ERROR:'咨询服务尚未完成配置'};return failure(result.errorCode,messages[result.errorCode]||'咨询服务暂不可用',requestId);}
function fallbackSummary(answers) { return { facts: answers.brief || answers.keyFacts || '', timeline: answers.keyFacts || '', disputedPoints: answers.desiredOutcome || '', missingInformation: ['brief','keyFacts','desiredOutcome'].filter((key)=>!answers[key]) }; }
function parseSummary(content) {
  const text = typeof content === 'string' ? content.trim() : '';
  const match = text.match(/\{[\s\S]*\}/);
  return JSON.parse(match ? match[0] : text);
}async function callModel(settings,messages){if(!settings||!settings.enabled||!settings.apiKey||!settings.baseUrl||!settings.model)return null;const response=await fetch(`${settings.baseUrl.replace(/\/$/,'')}/chat/completions`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${settings.apiKey}`},body:JSON.stringify({model:settings.model,messages,temperature:0.2}),signal:AbortSignal.timeout(Number(settings.timeoutMs||15000))});if(!response.ok)throw new Error('MODEL_REQUEST_FAILED');const body=await response.json();return body&&body.choices&&body.choices[0]&&body.choices[0].message&&body.choices[0].message.content;}

exports.main=async(event,context)=>{
  const requestId=requestIdOf(context); const {OPENID}=cloud.getWXContext(); const action=event&&event.action;
  if(!OPENID)return failure('UNAUTHENTICATED','无法获取当前微信身份',requestId);
  try {
    if(action==='templates'){const r=await callRpc('list_entry_case_templates',{p_entry_code:event.entryCode||''});const m=mapFailure(r,requestId);return m||{ok:true,data:r.templates||[]};}
    if(action==='createDraft'){const r=await callRpc('create_intake_draft',{p_openid:OPENID,p_entry_code:event.entryCode||'',p_case_type:event.caseType||''});const m=mapFailure(r,requestId);return m||{ok:true,data:r.draft};}
    if(action==='saveDraft'){const r=await callRpc('save_intake_draft',{p_openid:OPENID,p_draft_id:event.draftId||'',p_answers:event.answers||{},p_ai_summary:event.aiSummary||null});const m=mapFailure(r,requestId);return m||{ok:true,data:r};}
    if(action==='submit'){const name=typeof event.clientName==='string'?event.clientName.trim().slice(0,40):'';const phone=typeof event.contactPhone==='string'?event.contactPhone.trim().slice(0,30):'';if(!name||!phone)return failure('INVALID_INPUT','请填写称呼和联系电话',requestId);const r=await callRpc('submit_intake_draft',{p_openid:OPENID,p_draft_id:event.draftId||'',p_client_name:name,p_contact_phone:phone});const m=mapFailure(r,requestId);return m||{ok:true,data:r.lead};}
    if(action==='listLeads'){const r=await callRpc('list_lawyer_leads',{p_openid:OPENID});const m=mapFailure(r,requestId);return m||{ok:true,data:r.leads||[]};}
    if(action==='followUp'){const r=await callRpc('get_intake_draft_record',{p_openid:OPENID,p_draft_id:event.draftId||''});const m=mapFailure(r,requestId);if(m)return m;const answers=r.draft.answers||{};const missing=['brief','keyFacts','desiredOutcome'].filter((key)=>!answers[key]);if(!missing.length)return{ok:true,data:{question:'',targetField:''}};const questions={brief:'请用一句话说明你最希望律师了解的核心问题。',keyFacts:'请补充关键时间、人物、行为和沟通过程。',desiredOutcome:'请说明你希望律师协助你解决什么，以及目前最担心的问题。'};return{ok:true,data:{question:questions[missing[0]],targetField:missing[0]}};}
    if(action==='summarize'){const r=await callRpc('get_intake_draft_record',{p_openid:OPENID,p_draft_id:event.draftId||''});const m=mapFailure(r,requestId);if(m)return m;const settings=await callRpc('get_ai_runtime_settings',{});let summary=null,status='fallback';try{const content=await callModel(settings,[{role:'system',content:'你是案情信息整理助手，只整理事实，不提供法律意见。只返回 JSON：{"facts":"","timeline":"","disputedPoints":"","missingInformation":[]}。'},{role:'user',content:JSON.stringify({caseType:r.draft.caseType,answers:r.draft.answers})}]);if(content){summary=parseSummary(content);status='completed';}}catch(error){console.error('[intake] ai summary failed',error&&error.message?error.message:'unknown');}if(!summary)summary=fallbackSummary(r.draft.answers||{});const saved=await callRpc('save_intake_ai_summary',{p_openid:OPENID,p_draft_id:event.draftId||'',p_summary:summary,p_status:status});const sm=mapFailure(saved,requestId);return sm||{ok:true,data:{summary,aiStatus:status}};}
    if(action==='updateLeadStatus'){const r=await callRpc('update_lead_status',{p_openid:OPENID,p_lead_id:event.leadId||'',p_status:event.status||''});const m=mapFailure(r,requestId);return m||{ok:true,data:r};}
    return failure('INVALID_INPUT','不支持的咨询操作',requestId);
  } catch(error){console.error('[intake] request failed',error&&error.name?error.name:'unknown');return failure('INTERNAL_ERROR','咨询服务暂不可用',requestId);}
};
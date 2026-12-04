import type { CaseTemplate, IntakeApiResult, IntakeDraft, LawyerLead, LeadSummary } from './intake-contract';
export class IntakeApiError extends Error { readonly code: string; constructor(code: string, message: string) { super(message); this.name='IntakeApiError'; this.code=code; } }
async function call<T>(data: Record<string, unknown>, fallback: string): Promise<T> { const response=await wx.cloud.callFunction({name:'intake',data}); const result=response.result as IntakeApiResult<T>|undefined; if(!result||!result.ok) throw new IntakeApiError(result&&!result.ok?result.error.code:'INTERNAL_ERROR',result&&!result.ok?result.error.message:fallback); return result.data; }
export function getCaseTemplates(entryCode:string):Promise<CaseTemplate[]>{return call({action:'templates',entryCode},'案型读取失败');}
export function createIntakeDraft(entryCode:string,caseType:string):Promise<IntakeDraft>{return call({action:'createDraft',entryCode,caseType},'咨询草稿创建失败');}
export function saveIntakeDraft(draftId:string,answers:Record<string,string>):Promise<unknown>{return call({action:'saveDraft',draftId,answers},'案情保存失败');}
export function submitIntake(draftId:string,clientName:string,contactPhone:string):Promise<LeadSummary>{return call({action:'submit',draftId,clientName,contactPhone},'咨询提交失败');}
export function listLawyerLeads():Promise<LawyerLead[]>{return call({action:'listLeads'},'线索读取失败');}
export function getFollowUp(draftId:string):Promise<{question:string;targetField:string}>{return call({action:'followUp',draftId},'追问生成失败');}
export function summarizeIntake(draftId:string):Promise<{summary:{facts:string;timeline:string;disputedPoints:string;missingInformation:string[]};aiStatus:string}>{return call({action:'summarize',draftId},'摘要生成失败');}
export function updateLeadStatus(leadId:string,status:'new'|'following'|'closed'):Promise<unknown>{return call({action:'updateLeadStatus',leadId,status},'线索状态更新失败');}
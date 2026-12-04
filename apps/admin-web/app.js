const loginPanel = document.getElementById('loginPanel');
const contentPanel = document.getElementById('contentPanel');
const adminToken = document.getElementById('adminToken');
const statusBar = document.getElementById('statusBar');
const reviewList = document.getElementById('reviewList');
const leadsList = document.getElementById('leadsList');
const aiRunsList = document.getElementById('aiRunsList');
const leadDetailPanel = document.getElementById('leadDetailPanel');
const lawyersList = document.getElementById('lawyersList');
const refreshButton = document.getElementById('refreshButton');
const sections = {
  reviews: document.getElementById('reviewsSection'),
  ai: document.getElementById('aiSection'),
  leads: document.getElementById('leadsSection'),
  lawyers: document.getElementById('lawyersSection'),
};
let token = sessionStorage.getItem('paralegalAdminToken') || '';
let activeTab = 'reviews';

function apiUrl() { return window.ADMIN_API_URL || ''; }
async function api(action, extra = {}) {
  if (!apiUrl()) throw new Error('后台 API 地址尚未配置');
  const response = await fetch(apiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
    body: JSON.stringify({ action, adminToken: token, ...extra }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.ok) throw new Error((body.error && body.error.message) || '请求失败');
  return body.data;
}
function showLogin() { loginPanel.classList.remove('hidden'); contentPanel.classList.add('hidden'); refreshButton.classList.add('hidden'); }
function showContent() { loginPanel.classList.add('hidden'); contentPanel.classList.remove('hidden'); refreshButton.classList.remove('hidden'); }
function escapeHtml(value) { return String(value || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;'); }

async function loadReviews() {
  statusBar.textContent = '正在读取认证申请…';
  try {
    const items = await api('listVerifications');
    statusBar.textContent = `待审核 ${items.length} 条`;
    reviewList.innerHTML = items.length ? items.map((item) => `
      <article class="review-card" data-lawyer-id="${item.lawyerId}">
        <div class="review-head"><div><div class="review-name">${escapeHtml(item.displayName)}</div><div class="review-meta">${escapeHtml(item.firmName)} · ${escapeHtml(item.city)}</div></div><div class="review-meta">主页：${item.profileStatus === 'published' ? '已发布' : item.profileStatus}</div></div>
        <div class="review-license">执业证号：${escapeHtml(item.lawyerLicenseNo || '未填写')}</div>
        <div class="review-actions"><input class="reason" placeholder="驳回原因，可选" /><button class="approve" data-decision="approve">通过</button><button class="reject" data-decision="reject">驳回</button></div>
      </article>`).join('') : '<div class="empty">当前没有待审核的认证申请</div>';
    reviewList.querySelectorAll('button[data-decision]').forEach((button) => button.addEventListener('click', async () => {
      const card = button.closest('.review-card');
      try { await api('review', { lawyerId: card.dataset.lawyerId, decision: button.dataset.decision, reason: card.querySelector('.reason').value.trim() }); await loadReviews(); }
      catch (error) { statusBar.textContent = error.message; }
    }));
    showContent();
  } catch (error) { statusBar.textContent = error.message; showLogin(); }
}

async function loadAiSettings() {
  statusBar.textContent = '正在读取 AI 配置…';
  try {
    const s = await api('getAiSettings');
    document.getElementById('aiEnabled').checked = Boolean(s.enabled);
    document.getElementById('aiBaseUrl').value = s.baseUrl || '';
    document.getElementById('aiModel').value = s.model || '';
    document.getElementById('aiApiKey').value = '';
    document.getElementById('aiApiKey').placeholder = s.hasApiKey ? `已配置：${s.apiKeyMasked}，留空不修改` : '尚未配置 API Key';
    document.getElementById('aiTimeout').value = s.timeoutMs || 15000;
    document.getElementById('followUpPrompt').value = s.followUpPrompt || '';
    document.getElementById('summaryPrompt').value = s.summaryPrompt || '';
    statusBar.textContent = `AI 配置已加载${s.updatedAt ? ` · ${s.updatedAt}` : ''}`;
    showContent();
  } catch (error) { statusBar.textContent = error.message; showLogin(); }
}
async function loadAiRuns() {
  if (!aiRunsList) return;
  try {
    const runs = await api('listAiRuns');
    aiRunsList.innerHTML = runs.length ? runs.map((run) => `<div class="review-card"><div class="review-head"><div class="review-name">${escapeHtml(run.action)}</div><div class="review-meta">${escapeHtml(run.model || '')}</div></div><div class="review-meta">状态：${escapeHtml(run.status)} · Tokens：${run.totalTokens ?? '—'} · 耗时：${run.latencyMs ?? '—'}ms</div></div>`).join('') : '<div class="empty">暂无 AI 调用记录</div>';
  } catch (error) { aiRunsList.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`; }
}
async function saveAiSettings(event) {
  event.preventDefault();
  statusBar.textContent = '正在保存 AI 配置…';
  try {
    await api('saveAiSettings', {
      enabled: document.getElementById('aiEnabled').checked,
      baseUrl: document.getElementById('aiBaseUrl').value.trim(),
      model: document.getElementById('aiModel').value.trim(),
      apiKey: document.getElementById('aiApiKey').value.trim(),
      timeoutMs: Number(document.getElementById('aiTimeout').value),
      followUpPrompt: document.getElementById('followUpPrompt').value.trim(),
      summaryPrompt: document.getElementById('summaryPrompt').value.trim(),
    });
    statusBar.textContent = 'AI 配置已保存';
    await loadAiSettings();
  } catch (error) { statusBar.textContent = error.message; }
}

async function loadLeads() {
  statusBar.textContent = '正在读取线索…';
  leadDetailPanel.classList.add('hidden');
  try {
    const leads = await api('listLeads', { status: document.getElementById('leadStatusFilter').value, caseType: document.getElementById('leadCaseFilter').value, lawyerName: document.getElementById('leadLawyerFilter').value.trim() });
    statusBar.textContent = `线索 ${leads.length} 条`;
    leadsList.innerHTML = leads.length ? leads.map((item) => `
      <article class="review-card">
        <div class="review-head"><div><div class="review-name">${escapeHtml(item.clientName)}</div><div class="review-meta">${escapeHtml(item.lawyerName)} · ${escapeHtml(item.caseType)}</div></div><div class="review-meta">${escapeHtml(item.contactPhone)}</div></div>
        <div class="review-license">${escapeHtml(item.summary.brief || '未填写案情摘要')}</div>
        <div class="review-meta">状态：${escapeHtml(item.status)}</div>
        <div class="lead-status-actions"><button data-detail-id="${item.leadId}">查看详情</button><button data-lead-id="${item.leadId}" data-status="following">跟进中</button><button data-lead-id="${item.leadId}" data-status="closed">已结束</button></div>
      </article>`).join('') : '<div class="empty">目前没有线索数据</div>';
    leadsList.querySelectorAll('button[data-detail-id]').forEach((button) => button.addEventListener('click', () => { void showLeadDetail(button.dataset.detailId); }));
    leadsList.querySelectorAll('button[data-status]').forEach((button) => button.addEventListener('click', async () => { try { await api('updateLeadStatus', { leadId: button.dataset.leadId, status: button.dataset.status }); await loadLeads(); } catch (error) { statusBar.textContent = error.message; } }));
    showContent();
  } catch (error) { statusBar.textContent = error.message; showLogin(); }
}
async function showLeadDetail(leadId) {
  try {
    const lead = await api('getLead', { leadId });
    leadDetailPanel.classList.remove('hidden');
    leadDetailPanel.innerHTML = `<div class="review-head"><div><h2>${escapeHtml(lead.clientName)}</h2><div class="review-meta">${escapeHtml(lead.lawyerName)} · ${escapeHtml(lead.caseType)} · ${escapeHtml(lead.contactPhone)}</div></div><button class="ghost" id="closeLeadDetail">关闭</button></div><div class="review-license"><strong>案情说明：</strong>${escapeHtml(lead.summary.brief || '—')}</div><div class="review-license"><strong>关键经过：</strong>${escapeHtml(lead.summary.keyFacts || '—')}</div><div class="review-license"><strong>客户诉求：</strong>${escapeHtml(lead.summary.desiredOutcome || '—')}</div><div class="review-license"><strong>AI 摘要：</strong>${escapeHtml(JSON.stringify(lead.summary.aiSummary || {}, null, 2))}</div>`;
    document.getElementById('closeLeadDetail').addEventListener('click', () => leadDetailPanel.classList.add('hidden'));
  } catch (error) { statusBar.textContent = error.message; }
}

async function loadLawyers() {
  statusBar.textContent = '正在读取律师账号…';
  try {
    const items = await api('listLawyers');
    lawyersList.innerHTML = items.length ? items.map((item) => `<article class="review-card"><div class="review-head"><div><div class="review-name">${escapeHtml(item.displayName)}</div><div class="review-meta">${escapeHtml(item.firmName)} · 认证：${escapeHtml(item.verificationStatus)}</div></div><div class="review-meta">账号：${escapeHtml(item.accountStatus)} · 主页：${escapeHtml(item.profileStatus)}</div></div><div class="lead-status-actions"><button data-lawyer-id="${item.lawyerId}" data-account-status="${item.accountStatus === 'active' ? 'disabled' : 'active'}">${item.accountStatus === 'active' ? '禁用账号' : '恢复账号'}</button><button data-lawyer-id="${item.lawyerId}" data-profile-status="${item.profileStatus === 'offline' ? 'published' : 'offline'}">${item.profileStatus === 'offline' ? '恢复主页' : '下线主页'}</button></div></article>`).join('') : '<div class="empty">暂无律师账号</div>';
    lawyersList.querySelectorAll('button[data-account-status]').forEach((button) => button.addEventListener('click', async () => { try { await api('setLawyerAccountStatus', { lawyerId: button.dataset.lawyerId, status: button.dataset.accountStatus }); await loadLawyers(); } catch (error) { statusBar.textContent = error.message; } }));
    lawyersList.querySelectorAll('button[data-profile-status]').forEach((button) => button.addEventListener('click', async () => { try { await api('setLawyerProfileStatus', { lawyerId: button.dataset.lawyerId, status: button.dataset.profileStatus }); await loadLawyers(); } catch (error) { statusBar.textContent = error.message; } }));
    statusBar.textContent = `律师账号 ${items.length} 条`;
    showContent();
  } catch (error) { statusBar.textContent = error.message; showLogin(); }
}
async function loadActiveTab() {
  if (activeTab === 'ai') { await loadAiSettings(); await loadAiRuns(); return; }
  if (activeTab === 'leads') return loadLeads();
  if (activeTab === 'lawyers') return loadLawyers();
  return loadReviews();
}
document.querySelectorAll('.tab').forEach((button) => button.addEventListener('click', () => {
  activeTab = button.dataset.tab;
  document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('active', tab === button));
  Object.entries(sections).forEach(([key, section]) => section.classList.toggle('hidden', key !== activeTab));
  void loadActiveTab();
}));
document.getElementById('promptTestForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const resultBox = document.getElementById('testResult');
  resultBox.textContent = '正在调用 AI…';
  try {
    const result = await api('testAiPrompt', { prompt: document.getElementById('testPrompt').value.trim(), sample: document.getElementById('testSample').value.trim() });
    resultBox.textContent = `${result.content}\n\nTokens: ${result.totalTokens ?? '—'}`;
  } catch (error) { resultBox.textContent = error.message; }
});
document.getElementById('leadFilterButton').addEventListener('click', () => { if (token) void loadLeads(); });
document.getElementById('resetPromptsButton').addEventListener('click', async () => {
  statusBar.textContent = '正在恢复默认提示词…';
  try { await api('resetAiPrompts'); statusBar.textContent = '已恢复默认提示词'; await loadAiSettings(); }
  catch (error) { statusBar.textContent = error.message; }
});document.getElementById('aiForm').addEventListener('submit', saveAiSettings);
document.getElementById('loginButton').addEventListener('click', async () => { token = adminToken.value.trim(); if (!token) return; sessionStorage.setItem('paralegalAdminToken', token); await loadActiveTab(); });
refreshButton.addEventListener('click', () => { if (token) void loadActiveTab(); });
if (token) { adminToken.value = token; void loadActiveTab(); } else { showLogin(); }
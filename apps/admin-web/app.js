const loginPanel = document.getElementById('loginPanel');
const contentPanel = document.getElementById('contentPanel');
const adminToken = document.getElementById('adminToken');
const statusBar = document.getElementById('statusBar');
const reviewList = document.getElementById('reviewList');

let token = sessionStorage.getItem('paralegalAdminToken') || '';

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

function showLogin() { loginPanel.classList.remove('hidden'); contentPanel.classList.add('hidden'); }
function showContent() { loginPanel.classList.add('hidden'); contentPanel.classList.remove('hidden'); }

function escapeHtml(value) {
  return String(value || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

function renderItems(items) {
  if (!items.length) { reviewList.innerHTML = '<div class="empty">当前没有待审核的认证申请</div>'; return; }
  reviewList.innerHTML = items.map((item) => `
    <article class="review-card" data-lawyer-id="${item.lawyerId}">
      <div class="review-head">
        <div><div class="review-name">${escapeHtml(item.displayName)}</div><div class="review-meta">${escapeHtml(item.firmName)} · ${escapeHtml(item.city)}</div></div>
        <div class="review-meta">主页：${item.profileStatus === 'published' ? '已发布' : item.profileStatus}</div>
      </div>
      <div class="review-license">执业证号：${escapeHtml(item.lawyerLicenseNo || '未填写')}</div>
      <div class="review-actions">
        <input class="reason" placeholder="驳回原因，可选" />
        <button class="approve" data-decision="approve">通过</button>
        <button class="reject" data-decision="reject">驳回</button>
      </div>
    </article>`).join('');
  reviewList.querySelectorAll('button[data-decision]').forEach((button) => {
    button.addEventListener('click', async () => {
      const card = button.closest('.review-card');
      await review(card.dataset.lawyerId, button.dataset.decision, card.querySelector('.reason').value.trim());
    });
  });
}

async function loadReviews() {
  statusBar.textContent = '正在读取认证申请…';
  try {
    const items = await api('listVerifications');
    statusBar.textContent = `待审核 ${items.length} 条`;
    renderItems(items);
    showContent();
  } catch (error) { statusBar.textContent = error.message; showLogin(); }
}

async function review(lawyerId, decision, reason) {
  try {
    statusBar.textContent = '正在提交审核…';
    await api('review', { lawyerId, decision, reason });
    await loadReviews();
  } catch (error) { statusBar.textContent = error.message; showContent(); }
}

document.getElementById('loginButton').addEventListener('click', async () => {
  token = adminToken.value.trim();
  if (!token) return;
  sessionStorage.setItem('paralegalAdminToken', token);
  await loadReviews();
});
document.getElementById('refreshButton').addEventListener('click', () => { if (token) void loadReviews(); });
if (token) { adminToken.value = token; void loadReviews(); } else { showLogin(); }
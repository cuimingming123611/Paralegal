// ============================================================
// 律见 · 管理后台 应用逻辑
// 六大模块：仪表盘 / 律师管理 / 案件类型 / 线索管理 / 模型管理 / 智能体管理 / 系统账号
// ============================================================

// ---------- SVG 图标 ----------
const ICONS = {
  dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  lawyer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  caseType: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
  leads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  model: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/></svg>',
  agent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="8" width="14" height="10" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M12 12v.01"/></svg>',
  account: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>',
  del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M15 8l3 3M13 10l2 2"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  summary: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
  analyze: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l3-4 3 2 5-7"/></svg>',
  advice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.4 1 2.3V17h6v-1.2c0-.9.4-1.7 1-2.3A6 6 0 0 0 12 3z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
};
function icon(name, cls) {
  return '<span class="ic ' + (cls || '') + '">' + (ICONS[name] || '') + '</span>';
}

// ---------- 全局状态 ----------
const state = {
  route: 'dashboard',
  // 律师筛选
  lawyerFilter: 'all',
  lawyerKeyword: '',
  // 线索筛选
  leadFilter: 'all',
  leadKeyword: '',
  currentLeadId: null,
  // 弹窗
  modal: null,
  // 当前编辑对象
  editing: null,
};

const root = document.getElementById('admin-root');

// ---------- 菜单配置 ----------
const MENU = [
  { key: 'dashboard', label: '仪表盘', icon: 'dashboard', group: '总览' },
  { key: 'lawyers', label: '律师管理', icon: 'lawyer', group: '业务设置' },
  { key: 'caseTypes', label: '案件类型管理', icon: 'caseType', group: '业务设置' },
  { key: 'agents', label: '智能体管理', icon: 'agent', group: '业务设置' },
  { key: 'models', label: '模型管理', icon: 'model', group: '业务设置' },
  { key: 'leads', label: '线索管理', icon: 'leads', group: '业务管理' },
  { key: 'accounts', label: '系统账号', icon: 'account', group: '系统设置' },
];

// 面包屑标题
const ROUTE_TITLE = {
  dashboard: ['仪表盘', '经营数据概览'],
  lawyers: ['律师管理', '查看律师注册信息与审核'],
  caseTypes: ['案件类型管理', '配置案件分类、字段与采集方式'],
  leads: ['线索管理', '记录线索、用户回复与 AI 分析'],
  models: ['模型管理', '配置可用模型与 API Key'],
  agents: ['智能体管理', '配置各类案件的 AI 提示词'],
  accounts: ['系统账号', '管理系统后台账号与权限'],
};

// ---------- 渲染入口 ----------
function render() {
  const current = state.route;
  const crumbs = ROUTE_TITLE[current] || ['', ''];
  const pendingLeads = DB.getLeads().filter((l) => l.status === 'submitted').length;
  const pendingLawyers = DB.getLawyers().filter((l) => l.status === 'pending').length;

  let menuHtml = '';
  let lastGroup = '';
  MENU.forEach((m) => {
    if (m.group !== lastGroup) {
      menuHtml += '<div class="nav-group">' + m.group + '</div>';
      lastGroup = m.group;
    }
    let badge = '';
    if (m.key === 'leads' && pendingLeads > 0) badge = '<span class="nav-badge">' + pendingLeads + '</span>';
    if (m.key === 'lawyers' && pendingLawyers > 0) badge = '<span class="nav-badge">' + pendingLawyers + '</span>';
    menuHtml += '<div class="nav-item' + (m.key === current ? ' active' : '') + '" onclick="navigate(\'' + m.key + '\')">' +
      icon(m.icon) + '<span>' + m.label + '</span>' + badge + '</div>';
  });

  root.innerHTML =
    '<div class="layout">' +
      '<aside class="sidebar">' +
        '<div class="brand"><div class="brand-logo">律</div><div><div class="brand-name">律见 · 管理后台</div><div class="brand-sub">律师智能转化平台</div></div></div>' +
        menuHtml +
        '<div class="sidebar-foot">当前管理员：admin<br>v0.1.0 demo</div>' +
      '</aside>' +
      '<div class="main">' +
        '<header class="topbar">' +
          '<div class="topbar-title">' + crumbs[0] + '</div>' +
          '<div class="topbar-crumb">' + crumbs[1] + '</div>' +
          '<div class="topbar-right">' +
            '<button class="btn btn-ghost btn-sm" onclick="resetDemo()">' + icon('refresh') + '重置演示数据</button>' +
            '<div class="topbar-user"><div class="topbar-avatar">A</div><span class="topbar-username">admin · 超级管理员</span></div>' +
          '</div>' +
        '</header>' +
        '<div class="content">' + (VIEWS[current] ? VIEWS[current]() : '') + '</div>' +
      '</div>' +
    '</div>';
}

function navigate(key) { state.route = key; state.editing = null; render(); }
window.navigate = navigate;

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 1800);
}
window.toast = toast;

// ---------- 弹窗 ----------
function openModal(html, size) {
  state.modal = true;
  const mask = document.getElementById('modal-mask');
  mask.innerHTML = '<div class="modal ' + (size || 'md') + '">' + html + '</div>';
  mask.classList.add('show');
}
function closeModal() {
  state.modal = null;
  const mask = document.getElementById('modal-mask');
  mask.classList.remove('show');
  mask.innerHTML = '';
}
window.openModal = openModal;
window.closeModal = closeModal;

// ---------- 重置演示数据 ----------
function resetDemo() {
  if (!confirm('确定重置所有管理后台数据为初始演示状态吗？')) return;
  Object.keys(STORE).forEach((k) => localStorage.removeItem(STORE[k]));
  toast('已重置演示数据');
  render();
}
window.resetDemo = resetDemo;

// ============================================================
// 视图定义
// ============================================================
const VIEWS = {};

// ============ 仪表盘 ============
VIEWS.dashboard = function () {
  const lawyers = DB.getLawyers();
  const leads = DB.getLeads();
  const caseTypes = DB.getCaseTypes();
  const models = DB.getModels();
  const pendingLeads = leads.filter((l) => l.status === 'submitted').length;
  const pendingLawyers = lawyers.filter((l) => l.status === 'pending').length;
  const enabledModels = models.filter((m) => m.enabled).length;

  return '' +
    '<div class="stat-grid">' +
      '<div class="stat-card brand"><div class="v">' + lawyers.length + '</div><div class="k">注册律师</div><div class="trend">待审核 ' + pendingLawyers + ' 人</div></div>' +
      '<div class="stat-card accent"><div class="v">' + leads.length + '</div><div class="k">线索总数</div><div class="trend">待处理 ' + pendingLeads + ' 条</div></div>' +
      '<div class="stat-card"><div class="v">' + caseTypes.length + '</div><div class="k">案件类型</div><div class="trend" style="color:var(--green)">已启用 ' + caseTypes.filter((c) => c.enabled).length + ' 类</div></div>' +
      '<div class="stat-card"><div class="v">' + enabledModels + '</div><div class="k">启用模型</div><div class="trend" style="color:var(--ink-3)">共配置 ' + models.length + ' 个</div></div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-title">业务闭环流程</div>' +
      '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:13px;color:var(--ink-2)">' +
        ['案件类型配置', '律师注册审核', '客户提交线索', 'AI 追问采集', 'AI 分析建议', '律师跟进转化']
          .map((s, i, arr) => {
            let seg = '<span style="background:var(--brand-soft);color:var(--brand);padding:6px 14px;border-radius:8px;font-weight:600">' + s + '</span>';
            if (i < arr.length - 1) seg += '<span style="color:var(--ink-3)">' + icon('arrow') + '</span>';
            return seg;
          }).join('') +
      '</div>' +
    '</div>' +

    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px" class="detail-grid">' +
      '<div class="card">' +
        '<div class="card-title">最近注册律师</div>' +
        '<table><thead><tr><th>姓名</th><th>律所</th><th>状态</th></tr></thead><tbody>' +
        lawyers.slice(0, 5).map((l) =>
          '<tr><td>' + esc(l.name) + '</td><td>' + esc(l.firm) + '</td><td>' + lawyerStatusTag(l.status) + '</td></tr>'
        ).join('') +
        '</tbody></table>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-title">最近线索</div>' +
        '<table><thead><tr><th>客户</th><th>案件类型</th><th>状态</th></tr></thead><tbody>' +
        leads.slice(0, 5).map((l) => {
          const c = DB.getCaseTypes().find((x) => x.id === l.case);
          return '<tr><td>' + esc(l.name) + '</td><td>' + esc(c ? c.name : l.case) + '</td><td>' + leadStatusTag(l.status) + '</td></tr>';
        }).join('') +
        '</tbody></table>' +
      '</div>' +
    '</div>';
};

// ---------- 状态标签工具 ----------
function lawyerStatusTag(s) {
  const m = { approved: ['已通过', 'tag-green'], pending: ['待审核', 'tag-amber'], disabled: ['已停用', 'tag-gray'] };
  const t = m[s] || [s, 'tag-gray'];
  return '<span class="tag ' + t[1] + '">' + t[0] + '</span>';
}
function leadStatusTag(s) {
  const t = LEAD_STATUS[s] || { name: s, cls: 'gray' };
  return '<span class="tag tag-' + t.cls + '">' + t.name + '</span>';
}
function accountStatusTag(s) {
  return s === 'active' ? '<span class="tag tag-green">正常</span>' : '<span class="tag tag-gray">停用</span>';
}
function accountRoleName(r) {
  const x = ROLES.find((r2) => r2.key === r);
  return x ? x.name : r;
}

// ============================================================
// 1. 律师管理
// ============================================================
VIEWS.lawyers = function () {
  let lawyers = DB.getLawyers();
  const filter = state.lawyerFilter || 'all';
  const kw = (state.lawyerKeyword || '').trim();
  if (filter !== 'all') lawyers = lawyers.filter((l) => l.status === filter);
  if (kw) lawyers = lawyers.filter((l) => (l.name + l.firm + l.phone).indexOf(kw) >= 0);

  const filters = [
    { key: 'all', label: '全部' },
    { key: 'approved', label: '已通过' },
    { key: 'pending', label: '待审核' },
    { key: 'disabled', label: '已停用' },
  ];

  let rows = '';
  if (!lawyers.length) rows = '<tr><td colspan="7" style="text-align:center;color:var(--ink-3);padding:40px">暂无匹配的律师</td></tr>';
  else lawyers.forEach((l) => {
    rows += '<tr>' +
      '<td><b>' + esc(l.name) + '</b></td>' +
      '<td>' + esc(l.phone) + '</td>' +
      '<td>' + esc(l.firm) + '</td>' +
      '<td>' + esc(l.city) + '</td>' +
      '<td>' + esc(l.accept.join('、')) + '</td>' +
      '<td>' + lawyerStatusTag(l.status) + '</td>' +
      '<td class="td-actions">' +
        '<button class="btn btn-ghost btn-sm" onclick="viewLawyer(\'' + l.id + '\')">' + icon('eye') + '查看</button>' +
        '<button class="btn btn-ghost btn-sm" onclick="editLawyer(\'' + l.id + '\')">' + icon('edit') + '编辑</button>' +
        (l.status === 'pending'
          ? '<button class="btn btn-primary btn-sm" onclick="approveLawyer(\'' + l.id + '\')">' + icon('check') + '通过</button>'
          : (l.status === 'approved'
            ? '<button class="btn btn-danger btn-sm" onclick="disableLawyer(\'' + l.id + '\')">停用</button>'
            : '<button class="btn btn-primary btn-sm" onclick="enableLawyer(\'' + l.id + '\')">启用</button>')) +
      '</td>' +
    '</tr>';
  });

  return '' +
    '<div class="page-head">' +
      '<div><div class="page-title">律师管理</div><div class="page-desc">查看律师注册信息、审核资质、管理可接案件类型</div></div>' +
      '<div class="page-actions"><button class="btn btn-primary" onclick="addLawyer()">' + icon('plus') + '新增律师</button></div>' +
    '</div>' +
    '<div class="toolbar">' +
      '<div class="chips">' + filters.map((f) => '<div class="chip' + (f.key === filter ? ' sel' : '') + '" onclick="setLawyerFilter(\'' + f.key + '\')">' + f.label + '</div>').join('') + '</div>' +
      '<div class="spacer"></div>' +
      '<div class="input-group search"><input class="input" placeholder="搜索姓名/律所/电话" value="' + esc(state.lawyerKeyword) + '" oninput="setLawyerKeyword(this.value)">' + icon('search') + '</div>' +
    '</div>' +
    '<div class="card" style="padding:0">' +
      '<div class="table-wrap"><table><thead><tr><th>姓名</th><th>电话</th><th>律所</th><th>城市</th><th>可接案型</th><th>状态</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '</div>';
};
window.setLawyerFilter = function (k) { state.lawyerFilter = k; render(); };
window.setLawyerKeyword = function (v) { state.lawyerKeyword = v; render(); };

// 查看律师详情
window.viewLawyer = function (id) {
  const l = DB.getLawyers().find((x) => x.id === id);
  if (!l) return;
  openModal(
    '<div class="modal-head"><div class="modal-title">律师信息详情</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' +
      '<div class="kv-list">' +
        '<div class="kv-row"><div class="kv-k">姓名</div><div class="kv-v"><b>' + esc(l.name) + '</b> ' + lawyerStatusTag(l.status) + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">联系电话</div><div class="kv-v">' + esc(l.phone) + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">律所</div><div class="kv-v">' + esc(l.firm) + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">城市</div><div class="kv-v">' + esc(l.city) + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">执业年限</div><div class="kv-v">' + esc(l.years) + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">擅长领域</div><div class="kv-v">' + esc(l.field) + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">可接案型</div><div class="kv-v">' + esc(l.accept.join('、')) + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">身份核验</div><div class="kv-v">' + (l.verified ? '<span class="tag tag-green">已核验</span>' : '<span class="tag tag-amber">未核验</span>') + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">注册时间</div><div class="kv-v">' + esc(l.regTime) + '</div></div>' +
        '<div class="kv-row"><div class="kv-k">累计办案</div><div class="kv-v">' + l.cases + ' 件</div></div>' +
        '<div class="kv-row"><div class="kv-k">累计咨询</div><div class="kv-v">' + l.consult + ' 次</div></div>' +
        '<div class="kv-row"><div class="kv-k">个人履历</div><div class="kv-v">' + esc(l.intro) + '</div></div>' +
      '</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>',
    'sm'
  );
};

// 新增/编辑律师
window.addLawyer = function () { lawyerForm(null); };
window.editLawyer = function (id) { lawyerForm(DB.getLawyers().find((x) => x.id === id)); };

function lawyerForm(l) {
  const isNew = !l;
  const p = l || { id: '', name: '', phone: '', firm: '', city: '', years: '', field: '', intro: '', accept: [], verified: false, status: 'pending', cases: 0, consult: 0, regTime: nowStr() };
  const allTypes = DB.getCaseTypes().map((c) => c.name);
  const acceptOpts = allTypes.map((t) =>
    '<label class="chip' + (p.accept.indexOf(t) >= 0 ? ' sel' : '') + '" style="cursor:pointer"><input type="checkbox" style="display:none" ' + (p.accept.indexOf(t) >= 0 ? 'checked' : '') + ' onchange="toggleFormAccept(this,\'' + esc(t) + '\')">' + esc(t) + '</label>'
  ).join('');

  openModal(
    '<div class="modal-head"><div class="modal-title">' + (isNew ? '新增律师' : '编辑律师') + '</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' +
      '<div class="form-grid">' +
        '<div><label class="field-label">姓名 <span class="req">*</span></label><input class="input" id="f_name" value="' + esc(p.name) + '"></div>' +
        '<div><label class="field-label">联系电话 <span class="req">*</span></label><input class="input" id="f_phone" value="' + esc(p.phone) + '" maxlength="11"></div>' +
        '<div><label class="field-label">律所名称</label><input class="input" id="f_firm" value="' + esc(p.firm) + '"></div>' +
        '<div><label class="field-label">城市</label><input class="input" id="f_city" value="' + esc(p.city) + '"></div>' +
        '<div><label class="field-label">执业年限</label><input class="input" id="f_years" value="' + esc(p.years) + '"></div>' +
        '<div><label class="field-label">擅长领域</label><input class="input" id="f_field" value="' + esc(p.field) + '"></div>' +
        '<div class="full"><label class="field-label">可接案件类型</label><div class="chips" id="f_accept">' + acceptOpts + '</div></div>' +
        '<div class="full"><label class="field-label">个人履历介绍</label><textarea class="textarea" id="f_intro">' + esc(p.intro) + '</textarea></div>' +
      '</div>' +
    '</div>' +
    '<div class="modal-foot">' +
      '<button class="btn btn-ghost" onclick="closeModal()">取消</button>' +
      '<button class="btn btn-primary" onclick="saveLawyerForm(\'' + (isNew ? '' : p.id) + '\')">保存</button>' +
    '</div>',
    'md'
  );
  state._lawyerForm = p;
}
window.toggleFormAccept = function (cb, t) {
  const p = state._lawyerForm;
  const i = p.accept.indexOf(t);
  if (cb.checked && i < 0) p.accept.push(t);
  if (!cb.checked && i >= 0) p.accept.splice(i, 1);
};
window.saveLawyerForm = function (id) {
  const p = state._lawyerForm;
  p.name = document.getElementById('f_name').value.trim();
  p.phone = document.getElementById('f_phone').value.trim();
  p.firm = document.getElementById('f_firm').value.trim();
  p.city = document.getElementById('f_city').value.trim();
  p.years = document.getElementById('f_years').value.trim();
  p.field = document.getElementById('f_field').value.trim();
  p.intro = document.getElementById('f_intro').value.trim();
  if (!p.name) { toast('请填写姓名'); return; }
  if (!/^1\d{10}$/.test(p.phone)) { toast('请填写正确的手机号'); return; }
  const lawyers = DB.getLawyers();
  if (!id) { p.id = uid('LW'); lawyers.unshift(p); }
  else { const i = lawyers.findIndex((x) => x.id === id); if (i >= 0) lawyers[i] = p; }
  DB.setLawyers(lawyers);
  closeModal();
  toast('已保存');
  render();
};

window.approveLawyer = function (id) {
  const lawyers = DB.getLawyers();
  const l = lawyers.find((x) => x.id === id);
  if (l) { l.status = 'approved'; l.verified = true; DB.setLawyers(lawyers); toast('已通过审核'); render(); }
};
window.disableLawyer = function (id) {
  const lawyers = DB.getLawyers();
  const l = lawyers.find((x) => x.id === id);
  if (l) { l.status = 'disabled'; DB.setLawyers(lawyers); toast('已停用'); render(); }
};
window.enableLawyer = function (id) {
  const lawyers = DB.getLawyers();
  const l = lawyers.find((x) => x.id === id);
  if (l) { l.status = 'approved'; DB.setLawyers(lawyers); toast('已启用'); render(); }
};

// ============================================================
// 2. 案件类型管理
// ============================================================
VIEWS.caseTypes = function () {
  const types = DB.getCaseTypes();
  let cards = '';
  types.forEach((c) => {
    const fieldCount = c.fields.length;
    const formCount = c.fields.filter((f) => f.source === 'form').length;
    const dialogCount = c.fields.filter((f) => f.source === 'dialog').length;
    cards += '<div class="card" style="margin-bottom:14px">' +
      '<div style="display:flex;align-items:center;gap:12px">' +
        '<div style="width:42px;height:42px;border-radius:10px;background:' + esc(c.color) + '14;color:' + esc(c.color) + ';display:flex;align-items:center;justify-content:center;font-weight:700">' + esc(c.name.charAt(0)) + '</div>' +
        '<div style="flex:1"><div style="font-weight:700;font-size:15px">' + esc(c.name) + ' <span style="font-weight:400;font-size:12px;color:var(--ink-3);margin-left:6px">' + esc(c.desc) + '</span></div>' +
        '<div style="font-size:12px;color:var(--ink-3);margin-top:2px">字段 ' + fieldCount + ' 个（表单 ' + formCount + ' · 对话 ' + dialogCount + '） · 追问 ' + c.followups.length + ' 条</div></div>' +
        '<div style="display:flex;align-items:center;gap:12px">' +
          '<label class="switch"><input type="checkbox" ' + (c.enabled ? 'checked' : '') + ' onchange="toggleCaseType(\'' + c.id + '\',this.checked)"><span class="slider"></span></label>' +
          '<button class="btn btn-ghost btn-sm" onclick="editCaseType(\'' + c.id + '\')">' + icon('edit') + '编辑</button>' +
          '<button class="btn btn-danger btn-sm" onclick="deleteCaseType(\'' + c.id + '\')">' + icon('del') + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  });

  return '' +
    '<div class="page-head">' +
      '<div><div class="page-title">案件类型管理</div><div class="page-desc">设置律师可选的案件分类，配置每个分类需要采集的字段、填写方式与 AI 追问</div></div>' +
      '<div class="page-actions"><button class="btn btn-primary" onclick="addCaseType()">' + icon('plus') + '新增案件类型</button></div>' +
    '</div>' +
    '<div class="card" style="background:var(--brand-soft);border:1px solid #dbe6f5;box-shadow:none;margin-bottom:16px">' +
      '<div style="font-size:13px;color:var(--brand)">' + icon('summary') + ' 说明：每个字段可选择「表单填写」（小程序表单页收集）或「对话追问」（AI 在对话中获取）。字段类型决定前端控件样式（文本/日期/金额/单选/多选/多行）。</div>' +
    '</div>' +
    (cards || '<div class="card empty"><div class="big">📁</div><div>暂无案件类型，点击右上角新增</div></div>');
};
window.toggleCaseType = function (id, on) {
  const types = DB.getCaseTypes();
  const c = types.find((x) => x.id === id);
  if (c) { c.enabled = on; DB.setCaseTypes(types); toast(on ? '已启用' : '已停用'); render(); }
};
window.deleteCaseType = function (id) {
  if (!confirm('确定删除该案件类型？删除后相关配置将丢失。')) return;
  const types = DB.getCaseTypes();
  DB.setCaseTypes(types.filter((c) => c.id !== id));
  toast('已删除');
  render();
};

// 新增/编辑案件类型（含字段配置）
window.addCaseType = function () { caseTypeForm(null); };
window.editCaseType = function (id) { caseTypeForm(DB.getCaseTypes().find((x) => x.id === id)); };

function caseTypeForm(c) {
  const isNew = !c;
  state._caseForm = isNew
    ? { id: '', name: '', icon: 'contract', color: '#1d3a6e', desc: '', guide: '', enabled: true, fields: [], followups: [] }
    : JSON.parse(JSON.stringify(c));
  renderCaseTypeModal();
}

function renderCaseTypeModal() {
  const c = state._caseForm;
  let fieldRows = '';
  c.fields.forEach((f, i) => {
    fieldRows += '<div class="field-item">' +
      '<div class="drag">' + icon('arrow') + '</div>' +
      '<div class="fi-main">' +
        '<div class="fi-label">' + (i + 1) + '. ' + esc(f.label) + (f.required ? ' <span style="color:var(--red)">*</span>' : '') + '</div>' +
        '<div class="fi-meta">' + typeName(f.type) + ' · ' + sourceName(f.source) + (f.options && f.options.length ? ' · 选项 ' + f.options.length + ' 个' : '') + '</div>' +
      '</div>' +
      '<div class="fi-actions">' +
        '<button class="btn btn-ghost btn-sm" onclick="moveField(' + i + ',-1)">' + icon('up') + '</button>' +
        '<button class="btn btn-ghost btn-sm" onclick="moveField(' + i + ',1)">' + icon('down') + '</button>' +
        '<button class="btn btn-ghost btn-sm" onclick="editField(' + i + ')">' + icon('edit') + '</button>' +
        '<button class="btn btn-danger btn-sm" onclick="removeField(' + i + ')">' + icon('del') + '</button>' +
      '</div>' +
    '</div>';
  });
  if (!c.fields.length) fieldRows = '<div class="empty" style="padding:20px">暂无字段，点击下方「添加字段」</div>';

  let followupRows = '';
  c.followups.forEach((q, i) => {
    followupRows += '<div class="field-item"><div class="fi-main"><div class="fi-label">追问 ' + (i + 1) + '</div><div class="fi-meta">' + esc(q) + '</div></div>' +
      '<button class="btn btn-danger btn-sm" onclick="removeFollowup(' + i + ')">' + icon('del') + '</button></div>';
  });
  if (!c.followups.length) followupRows = '<div class="empty" style="padding:20px">暂无 AI 追问</div>';

  openModal(
    '<div class="modal-head"><div class="modal-title">' + (c.id ? '编辑案件类型' : '新增案件类型') + '</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' +
      '<div class="form-grid">' +
        '<div><label class="field-label">案件类型名称 <span class="req">*</span></label><input class="input" id="ct_name" value="' + esc(c.name) + '" oninput="state._caseForm.name=this.value"></div>' +
        '<div><label class="field-label">描述</label><input class="input" id="ct_desc" value="' + esc(c.desc) + '" oninput="state._caseForm.desc=this.value" placeholder="例如：欠薪 · 未签合同"></div>' +
        '<div><label class="field-label">标识色</label><input class="input" id="ct_color" type="color" value="' + esc(c.color) + '" oninput="state._caseForm.color=this.value" style="padding:3px;height:40px"></div>' +
        '<div><label class="field-label">启用状态</label><div style="padding-top:8px"><label class="switch"><input type="checkbox" id="ct_enabled" ' + (c.enabled ? 'checked' : '') + ' onchange="state._caseForm.enabled=this.checked"><span class="slider"></span></label></div></div>' +
        '<div class="full"><label class="field-label">引导语（AI 开场白）</label><textarea class="textarea" id="ct_guide" oninput="state._caseForm.guide=this.value">' + esc(c.guide) + '</textarea><div class="field-hint">客户选择该案型后，AI 首先说出的引导语</div></div>' +
      '</div>' +
      '<div style="margin:22px 0 10px;display:flex;align-items:center;justify-content:space-between">' +
        '<div style="font-weight:700">采集字段 <span style="font-weight:400;font-size:12px;color:var(--ink-3)">（配置用户需要填写的信息）</span></div>' +
        '<button class="btn btn-primary btn-sm" onclick="addField()">' + icon('plus') + '添加字段</button>' +
      '</div>' +
      '<div class="field-list">' + fieldRows + '</div>' +
      '<div style="margin:22px 0 10px;display:flex;align-items:center;justify-content:space-between">' +
        '<div style="font-weight:700">AI 追问 <span style="font-weight:400;font-size:12px;color:var(--ink-3)">（对话中依次追问）</span></div>' +
        '<button class="btn btn-ghost btn-sm" onclick="addFollowup()">' + icon('plus') + '添加追问</button>' +
      '</div>' +
      '<div class="field-list">' + followupRows + '</div>' +
    '</div>' +
    '<div class="modal-foot">' +
      '<button class="btn btn-ghost" onclick="closeModal()">取消</button>' +
      '<button class="btn btn-primary" onclick="saveCaseType()">保存</button>' +
    '</div>',
    'lg'
  );
}

window.moveField = function (i, dir) {
  const f = state._caseForm.fields;
  const j = i + dir;
  if (j < 0 || j >= f.length) return;
  const t = f[i]; f[i] = f[j]; f[j] = t;
  renderCaseTypeModal();
};
window.removeField = function (i) {
  state._caseForm.fields.splice(i, 1);
  renderCaseTypeModal();
};
window.removeFollowup = function (i) {
  state._caseForm.followups.splice(i, 1);
  renderCaseTypeModal();
};
window.addFollowup = function () {
  const q = prompt('请输入 AI 追问的问题内容：');
  if (q && q.trim()) { state._caseForm.followups.push(q.trim()); renderCaseTypeModal(); }
};

// 字段编辑弹窗
window.addField = function () { fieldForm(null); };
window.editField = function (i) { fieldForm(i); };

function fieldForm(idx) {
  const isNew = idx === null;
  const f = isNew ? { id: uid('f'), label: '', type: 'text', source: 'form', required: false, placeholder: '', options: [] } : state._caseForm.fields[idx];
  state._fieldForm = { idx: idx, data: JSON.parse(JSON.stringify(f)) };

  openModal(
    '<div class="modal-head"><div class="modal-title">' + (isNew ? '添加字段' : '编辑字段') + '</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' +
      '<div class="form-grid">' +
        '<div class="full"><label class="field-label">字段名称 <span class="req">*</span></label><input class="input" id="fd_label" value="' + esc(f.label) + '" placeholder="例如：用人单位名称"></div>' +
        '<div><label class="field-label">字段类型</label><select class="select" id="fd_type" onchange="onFieldTypeChange(this.value)">' +
          FIELD_TYPES.map((t) => '<option value="' + t.key + '" ' + (f.type === t.key ? 'selected' : '') + '>' + t.name + '（' + t.desc + '）</option>').join('') +
        '</select></div>' +
        '<div><label class="field-label">填写方式</label><select class="select" id="fd_source">' +
          Object.keys(FIELD_SOURCE).map((k) => '<option value="' + k + '" ' + (f.source === k ? 'selected' : '') + '>' + FIELD_SOURCE[k].name + '（' + FIELD_SOURCE[k].desc + '）</option>').join('') +
        '</select></div>' +
        '<div><label class="field-label">是否必填</label><div style="padding-top:8px"><label class="switch"><input type="checkbox" id="fd_required" ' + (f.required ? 'checked' : '') + '><span class="slider"></span></label></div></div>' +
        '<div><label class="field-label">占位提示</label><input class="input" id="fd_placeholder" value="' + esc(f.placeholder) + '" placeholder="例如：请输入…"></div>' +
        '<div class="full" id="fd_options_wrap" style="' + (f.type === 'single' || f.type === 'multi' ? '' : 'display:none') + '">' +
          '<label class="field-label">选项（每行一个）</label>' +
          '<textarea class="textarea" id="fd_options" placeholder="选项1&#10;选项2&#10;选项3">' + esc((f.options || []).join('\n')) + '</textarea>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="modal-foot">' +
      '<button class="btn btn-ghost" onclick="closeModal()">取消</button>' +
      '<button class="btn btn-primary" onclick="saveField()">确定</button>' +
    '</div>',
    'md'
  );
}
window.onFieldTypeChange = function (t) {
  document.getElementById('fd_options_wrap').style.display = (t === 'single' || t === 'multi') ? '' : 'none';
};
window.saveField = function () {
  const sf = state._fieldForm;
  const f = sf.data;
  f.label = document.getElementById('fd_label').value.trim();
  f.type = document.getElementById('fd_type').value;
  f.source = document.getElementById('fd_source').value;
  f.required = document.getElementById('fd_required').checked;
  f.placeholder = document.getElementById('fd_placeholder').value.trim();
  if (f.type === 'single' || f.type === 'multi') {
    f.options = document.getElementById('fd_options').value.split('\n').map((s) => s.trim()).filter(Boolean);
  } else {
    f.options = [];
  }
  if (!f.label) { toast('请填写字段名称'); return; }
  if (sf.idx === null) state._caseForm.fields.push(f);
  else state._caseForm.fields[sf.idx] = f;
  renderCaseTypeModal();
};

window.saveCaseType = function () {
  const c = state._caseForm;
  if (!c.name.trim()) { toast('请填写案件类型名称'); return; }
  const types = DB.getCaseTypes();
  const i = types.findIndex((x) => x.id === c.id);
  if (i >= 0) types[i] = c;
  else { c.id = uid('ct'); types.push(c); }
  DB.setCaseTypes(types);
  closeModal();
  toast('已保存');
  render();
};

// ============================================================
// 3. 线索管理
// ============================================================
VIEWS.leads = function () {
  let leads = DB.getLeads();
  const filter = state.leadFilter || 'all';
  const kw = (state.leadKeyword || '').trim();
  if (filter !== 'all') leads = leads.filter((l) => l.status === filter);
  if (kw) leads = leads.filter((l) => (l.name + l.phone + l.channel).indexOf(kw) >= 0);

  const filters = [
    { key: 'all', label: '全部' },
    { key: 'submitted', label: '待处理' },
    { key: 'processed', label: '已处理' },
  ];

  let rows = '';
  if (!leads.length) rows = '<tr><td colspan="7" style="text-align:center;color:var(--ink-3);padding:40px">暂无匹配的线索</td></tr>';
  else leads.forEach((l) => {
    const c = DB.getCaseTypes().find((x) => x.id === l.case);
    rows += '<tr>' +
      '<td>' + (l.unread ? '<span style="display:inline-block;width:8px;height:8px;background:var(--red);border-radius:50%;margin-right:6px"></span>' : '') + '<b>' + esc(l.name) + '</b></td>' +
      '<td>' + esc(l.phone) + '</td>' +
      '<td>' + esc(c ? c.name : l.case) + '</td>' +
      '<td>' + esc(l.channel) + '</td>' +
      '<td style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(l.summary.one_line) + '">' + esc(l.summary.one_line) + '</td>' +
      '<td>' + esc(l.time) + '</td>' +
      '<td>' + leadStatusTag(l.status) + '</td>' +
      '<td class="td-actions">' +
        '<button class="btn btn-primary btn-sm" onclick="viewLead(\'' + l.id + '\')">' + icon('eye') + '详情</button>' +
        (l.status === 'submitted'
          ? '<button class="btn btn-accent btn-sm" onclick="processLead(\'' + l.id + '\')">' + icon('check') + '标记已处理</button>'
          : '<button class="btn btn-ghost btn-sm" onclick="reopenLead(\'' + l.id + '\')">重新打开</button>') +
      '</td>' +
    '</tr>';
  });

  return '' +
    '<div class="page-head">' +
      '<div><div class="page-title">线索管理</div><div class="page-desc">记录客户线索、表单回复、对话内容与 AI 总结分析</div></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" onclick="addLead()">' + icon('plus') + '手动录入线索</button></div>' +
    '</div>' +
    '<div class="toolbar">' +
      '<div class="chips">' + filters.map((f) => '<div class="chip' + (f.key === filter ? ' sel' : '') + '" onclick="setLeadFilter(\'' + f.key + '\')">' + f.label + '</div>').join('') + '</div>' +
      '<div class="spacer"></div>' +
      '<div class="input-group search"><input class="input" placeholder="搜索客户/电话/渠道" value="' + esc(state.leadKeyword) + '" oninput="setLeadKeyword(this.value)">' + icon('search') + '</div>' +
    '</div>' +
    '<div class="card" style="padding:0">' +
      '<div class="table-wrap"><table><thead><tr><th>客户</th><th>电话</th><th>案件类型</th><th>来源渠道</th><th>案情一句话</th><th>提交时间</th><th>状态</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '</div>';
};
window.setLeadFilter = function (k) { state.leadFilter = k; render(); };
window.setLeadKeyword = function (v) { state.leadKeyword = v; render(); };

// 线索详情
window.viewLead = function (id) {
  const leads = DB.getLeads();
  const l = leads.find((x) => x.id === id);
  if (!l) return;
  if (l.unread) { l.unread = false; DB.setLeads(leads); }
  state.currentLeadId = id;
  const c = DB.getCaseTypes().find((x) => x.id === l.case);
  const s = l.summary;

  // 表单回复
  let formRows = '';
  (l.formAnswers || []).forEach((f) => {
    formRows += '<div class="kv-row"><div class="kv-k">' + esc(f.label) + '</div><div class="kv-v">' + esc(f.value) + '</div></div>';
  });

  // AI 追问 Q&A
  let followHtml = '';
  (l.followupQA || []).forEach((f) => {
    followHtml += '<div class="msg ai"><div class="bubble"><b style="font-size:11px;color:var(--brand)">AI 追问</b><br>' + esc(f.question) + '</div></div>' +
      '<div class="msg user"><div class="bubble">' + esc(f.answer) + '</div></div>';
  });

  // 对话记录
  let transHtml = '';
  (l.transcript || []).forEach((t) => {
    transHtml += '<div class="msg ' + (t.role === 'user' ? 'user' : 'ai') + '"><div class="bubble">' + esc(t.text) + '</div></div>';
  });

  const evidenceHtml = (s.evidence && s.evidence.length)
    ? (Array.isArray(s.evidence) ? s.evidence.map((e) => '· ' + esc(e)).join('<br>') : esc(s.evidence))
    : '（暂无）';

  const body =
    '<div class="detail-grid">' +
      // 左栏：客户信息 + 表单回复
      '<div>' +
        '<div class="card">' +
          '<div class="card-title">客户信息</div>' +
          '<div class="kv-list">' +
            '<div class="kv-row"><div class="kv-k">客户</div><div class="kv-v"><b>' + esc(l.name) + '</b></div></div>' +
            '<div class="kv-row"><div class="kv-k">电话</div><div class="kv-v">' + esc(l.phone) + '</div></div>' +
            '<div class="kv-row"><div class="kv-k">案件类型</div><div class="kv-v">' + esc(c ? c.name : l.case) + '</div></div>' +
            '<div class="kv-row"><div class="kv-k">来源渠道</div><div class="kv-v">' + esc(l.channel) + '</div></div>' +
            '<div class="kv-row"><div class="kv-k">提交时间</div><div class="kv-v">' + esc(l.time) + '</div></div>' +
            '<div class="kv-row"><div class="kv-k">状态</div><div class="kv-v">' + leadStatusTag(l.status) + '</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-title">用户填写的表单信息</div>' +
          '<div class="kv-list">' + (formRows || '<div style="color:var(--ink-3)">（暂无）</div>') + '</div>' +
        '</div>' +
      '</div>' +
      // 右栏：AI 总结分析
      '<div>' +
        '<div class="card">' +
          '<div class="card-title">' + icon('summary') + 'AI 案情摘要</div>' +
          '<div class="summary-block"><div class="sb-title"><span class="bar"></span>一句话案情</div><div class="sb-body">' + esc(s.one_line) + '</div></div>' +
          '<div class="summary-block"><div class="sb-title"><span class="bar"></span>关键时间线</div><ul class="timeline">' + (s.timeline || []).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' +
          '<div class="summary-block"><div class="sb-title"><span class="bar"></span>主要争议</div><div class="sb-body">' + esc(s.dispute) + '</div></div>' +
          '<div class="summary-block"><div class="sb-title"><span class="bar"></span>客户诉求</div><div class="sb-body">' + esc(s.demand) + '</div></div>' +
          '<div class="summary-block"><div class="sb-title"><span class="bar"></span>已有证据</div><div class="sb-body">' + evidenceHtml + '</div></div>' +
          '<div class="summary-block"><div class="sb-title" style="color:var(--amber)"><span class="bar" style="background:var(--amber)"></span>待核实信息</div><div class="sb-body">' + esc(s.missing || '（暂无）') + '</div></div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-title" style="color:var(--brand)">' + icon('analyze') + 'AI 分析结论</div>' +
          '<div class="sb-body">' + esc(s.conclusion || '（暂无）') + '</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-title" style="color:var(--green)">' + icon('advice') + 'AI 处理建议</div>' +
          '<div class="sb-body" style="white-space:pre-line">' + esc(s.advice || '（暂无）') + '</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-title">' + icon('chat') + 'AI 追问与用户回复</div>' +
          (followHtml || '<div style="color:var(--ink-3)">（暂无）</div>') +
        '</div>' +
        '<div class="card">' +
          '<div class="card-title">' + icon('chat') + '原始对话记录</div>' +
          (transHtml || '<div style="color:var(--ink-3)">（暂无）</div>') +
        '</div>' +
      '</div>' +
    '</div>';

  openModal(
    '<div class="modal-head"><div class="modal-title">线索详情 · ' + esc(l.name) + '</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' + body + '</div>' +
    '<div class="modal-foot">' +
      (l.status === 'submitted'
        ? '<button class="btn btn-accent" onclick="processLeadFromModal(\'' + l.id + '\')">' + icon('check') + '标记已处理</button>'
        : '<button class="btn btn-ghost" onclick="reopenLeadFromModal(\'' + l.id + '\')">重新打开</button>') +
      '<button class="btn btn-ghost" onclick="closeModal()">关闭</button>' +
    '</div>',
    'lg'
  );
};
window.processLead = function (id) { setLeadStatus(id, 'processed'); };
window.reopenLead = function (id) { setLeadStatus(id, 'submitted'); };
function setLeadStatus(id, status) {
  const leads = DB.getLeads();
  const l = leads.find((x) => x.id === id);
  if (l) { l.status = status; DB.setLeads(leads); toast(status === 'processed' ? '已标记处理' : '已重新打开'); render(); }
}
window.processLeadFromModal = function (id) { setLeadStatus(id, 'processed'); closeModal(); };
window.reopenLeadFromModal = function (id) { setLeadStatus(id, 'submitted'); closeModal(); };

// 手动录入线索
window.addLead = function () {
  const caseOpts = DB.getCaseTypes().map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('');
  openModal(
    '<div class="modal-head"><div class="modal-title">手动录入线索</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' +
      '<div class="form-grid">' +
        '<div><label class="field-label">客户称呼 <span class="req">*</span></label><input class="input" id="ld_name" placeholder="例如：王先生"></div>' +
        '<div><label class="field-label">联系电话 <span class="req">*</span></label><input class="input" id="ld_phone" maxlength="11"></div>' +
        '<div><label class="field-label">案件类型</label><select class="select" id="ld_case">' + caseOpts + '</select></div>' +
        '<div><label class="field-label">来源渠道</label><input class="input" id="ld_channel" value="线下"></div>' +
        '<div class="full"><label class="field-label">案情描述</label><textarea class="textarea" id="ld_desc" placeholder="简要描述客户咨询的案情…"></textarea></div>' +
      '</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveLead()">保存</button></div>',
    'md'
  );
};
window.saveLead = function () {
  const name = document.getElementById('ld_name').value.trim();
  const phone = document.getElementById('ld_phone').value.trim();
  const caseId = document.getElementById('ld_case').value;
  const channel = document.getElementById('ld_channel').value.trim() || '线下';
  const desc = document.getElementById('ld_desc').value.trim();
  if (!name) { toast('请填写客户称呼'); return; }
  if (!/^1\d{10}$/.test(phone)) { toast('请填写正确的手机号'); return; }
  const leads = DB.getLeads();
  leads.unshift({
    id: uid('L'),
    name: name,
    phone: maskPhone(phone),
    case: caseId,
    status: 'submitted',
    time: nowStr(),
    channel: channel,
    unread: true,
    summary: {
      one_line: desc || '（待补充案情）',
      timeline: [],
      dispute: '（待分析）',
      demand: '（待分析）',
      evidence: [],
      missing: '',
      conclusion: '',
      advice: '',
    },
    formAnswers: [],
    followupQA: [],
    transcript: [{ role: 'user', text: desc || '' }],
  });
  DB.setLeads(leads);
  closeModal();
  toast('已录入线索');
  render();
};

// ============================================================
// 4. 模型管理
// ============================================================
VIEWS.models = function () {
  const models = DB.getModels();
  let rows = '';
  models.forEach((m) => {
    rows += '<tr>' +
      '<td><b>' + esc(m.vendor) + '</b></td>' +
      '<td>' + esc(m.modelName) + '</td>' +
      '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(m.baseUrl) + '">' + esc(m.baseUrl) + '</td>' +
      '<td><code style="background:#f1f3f7;padding:2px 6px;border-radius:4px;font-size:12px">' + esc(m.apiKey) + '</code></td>' +
      '<td>' + m.temperature + '</td>' +
      '<td>' + m.maxTokens + '</td>' +
      '<td>' + esc(m.usage) + '</td>' +
      '<td><label class="switch"><input type="checkbox" ' + (m.enabled ? 'checked' : '') + ' onchange="toggleModel(\'' + m.id + '\',this.checked)"><span class="slider"></span></label></td>' +
      '<td class="td-actions">' +
        '<button class="btn btn-ghost btn-sm" onclick="editModel(\'' + m.id + '\')">' + icon('edit') + '编辑</button>' +
        '<button class="btn btn-danger btn-sm" onclick="deleteModel(\'' + m.id + '\')">' + icon('del') + '</button>' +
      '</td>' +
    '</tr>';
  });

  return '' +
    '<div class="page-head">' +
      '<div><div class="page-title">模型管理</div><div class="page-desc">配置可调用的大模型、API 地址与密钥，用于 AI 追问、摘要、分析与建议</div></div>' +
      '<div class="page-actions"><button class="btn btn-primary" onclick="addModel()">' + icon('plus') + '新增模型</button></div>' +
    '</div>' +
    '<div class="card" style="background:var(--amber-soft);border:1px solid #f0e0c0;box-shadow:none;margin-bottom:16px">' +
      '<div style="font-size:13px;color:var(--amber)">' + icon('key') + ' 安全提示：API Key 仅做脱敏展示，完整密钥请妥善保管，不要在页面明文暴露。</div>' +
    '</div>' +
    '<div class="card" style="padding:0">' +
      '<div class="table-wrap"><table><thead><tr><th>厂商</th><th>模型</th><th>Base URL</th><th>API Key</th><th>温度</th><th>最大 Token</th><th>用途</th><th>启用</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '</div>';
};
window.toggleModel = function (id, on) {
  const models = DB.getModels();
  const m = models.find((x) => x.id === id);
  if (m) { m.enabled = on; DB.setModels(models); toast(on ? '已启用' : '已停用'); render(); }
};
window.deleteModel = function (id) {
  if (!confirm('确定删除该模型配置？')) return;
  DB.setModels(DB.getModels().filter((m) => m.id !== id));
  toast('已删除');
  render();
};
window.addModel = function () { modelForm(null); };
window.editModel = function (id) { modelForm(DB.getModels().find((x) => x.id === id)); };

function modelForm(m) {
  const isNew = !m;
  const p = m || { id: '', vendor: '', modelName: '', baseUrl: '', apiKey: '', enabled: false, temperature: 0.7, maxTokens: 2048, usage: '' };
  openModal(
    '<div class="modal-head"><div class="modal-title">' + (isNew ? '新增模型' : '编辑模型') + '</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' +
      '<div class="form-grid">' +
        '<div><label class="field-label">厂商 <span class="req">*</span></label><select class="select" id="md_vendor">' +
          MODEL_VENDORS.map((v) => '<option value="' + v + '" ' + (p.vendor === v ? 'selected' : '') + '>' + v + '</option>').join('') +
        '</select></div>' +
        '<div><label class="field-label">模型名称 <span class="req">*</span></label><input class="input" id="md_name" value="' + esc(p.modelName) + '" placeholder="例如：deepseek-chat"></div>' +
        '<div class="full"><label class="field-label">Base URL</label><input class="input" id="md_url" value="' + esc(p.baseUrl) + '" placeholder="https://api.xxx.com/v1"></div>' +
        '<div class="full"><label class="field-label">API Key <span class="req">*</span></label><input class="input" id="md_key" type="password" value="' + esc(p.apiKey) + '" placeholder="输入 API Key"><div class="field-hint">密钥将脱敏存储（仅保留前后缀）</div></div>' +
        '<div><label class="field-label">温度 (temperature)</label><input class="input" id="md_temp" type="number" step="0.1" min="0" max="2" value="' + p.temperature + '"></div>' +
        '<div><label class="field-label">最大 Token</label><input class="input" id="md_tokens" type="number" value="' + p.maxTokens + '"></div>' +
        '<div class="full"><label class="field-label">用途说明</label><input class="input" id="md_usage" value="' + esc(p.usage) + '" placeholder="例如：追问 / 摘要 / 分析 / 建议"></div>' +
      '</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveModel(\'' + (isNew ? '' : p.id) + '\')">保存</button></div>',
    'md'
  );
}
window.saveModel = function (id) {
  const vendor = document.getElementById('md_vendor').value;
  const modelName = document.getElementById('md_name').value.trim();
  const baseUrl = document.getElementById('md_url').value.trim();
  let apiKey = document.getElementById('md_key').value.trim();
  const temperature = parseFloat(document.getElementById('md_temp').value) || 0.7;
  const maxTokens = parseInt(document.getElementById('md_tokens').value) || 2048;
  const usage = document.getElementById('md_usage').value.trim();
  if (!vendor) { toast('请选择厂商'); return; }
  if (!modelName) { toast('请填写模型名称'); return; }
  if (!apiKey) { toast('请填写 API Key'); return; }
  // 脱敏存储：保留前 3 位 + 后 4 位
  apiKey = apiKey.length > 12 ? apiKey.slice(0, 3) + '******' + apiKey.slice(-4) : '******';
  const models = DB.getModels();
  const obj = { id: id || uid('M'), vendor, modelName, baseUrl, apiKey, enabled: id ? (models.find((x) => x.id === id) || {}).enabled : false, temperature, maxTokens, usage };
  if (!id) models.unshift(obj);
  else { const i = models.findIndex((x) => x.id === id); if (i >= 0) models[i] = obj; }
  DB.setModels(models);
  closeModal();
  toast('已保存（密钥已脱敏）');
  render();
};

// ============================================================
// 5. 智能体管理
// ============================================================
const PROMPT_DEFS = [
  { key: 'followup', name: 'AI 追问', color: '#1d3a6e', desc: '在对话中引导客户补充关键事实' },
  { key: 'summary',  name: '案情摘要', color: '#1d7a4f', desc: '将对话内容整理为结构化案件摘要' },
  { key: 'analysis', name: 'AI 分析', color: '#b7791f', desc: '分析法律关系、争议焦点与证据' },
  { key: 'advice',   name: 'AI 建议', color: '#6b4fa0', desc: '给出可执行的行动建议' },
];

VIEWS.agents = function () {
  const agents = DB.getAgents();
  const types = DB.getCaseTypes();
  const models = DB.getModels();

  let cards = '';
  // 对每个案件类型展示提示词配置入口
  types.forEach((ct) => {
    const ag = agents.find((a) => a.id === ct.id) || { prompts: {}, modelId: '' };
    const configured = PROMPT_DEFS.filter((p) => (ag.prompts[p.key] || '').trim()).length;
    const boundModel = models.find((m) => m.id === ag.modelId);
    const modelTag = boundModel
      ? '<span class="tag tag-brand" style="margin-left:8px">' + esc(boundModel.vendor + ' · ' + boundModel.modelName) + '</span>'
      : '<span class="tag tag-amber" style="margin-left:8px">未绑定模型</span>';
    cards += '<div class="card" style="margin-bottom:14px">' +
      '<div style="display:flex;align-items:center;gap:12px">' +
        '<div style="width:42px;height:42px;border-radius:10px;background:' + esc(ct.color) + '14;color:' + esc(ct.color) + ';display:flex;align-items:center;justify-content:center;font-weight:700">' + esc(ct.name.charAt(0)) + '</div>' +
        '<div style="flex:1"><div style="font-weight:700;font-size:15px">' + esc(ct.name) + modelTag + '</div>' +
        '<div style="font-size:12px;color:var(--ink-3);margin-top:2px">已配置提示词 ' + configured + ' / ' + PROMPT_DEFS.length + '</div></div>' +
        '<button class="btn btn-primary btn-sm" onclick="editAgent(\'' + ct.id + '\')">' + icon('edit') + '配置提示词</button>' +
      '</div>' +
    '</div>';
  });

  return '' +
    '<div class="page-head">' +
      '<div><div class="page-title">智能体管理</div><div class="page-desc">为每种案件类型配置 AI 追问、案情摘要、AI 分析、AI 建议四类提示词</div></div>' +
    '</div>' +
    '<div class="card" style="background:var(--brand-soft);border:1px solid #dbe6f5;box-shadow:none;margin-bottom:16px">' +
      '<div style="font-size:13px;color:var(--brand)">' + icon('agent') + ' 提示词支持变量占位符：<code>{case_name}</code> 案件类型、<code>{user_input}</code> 用户输入、<code>{dialogue}</code> 对话记录、<code>{summary}</code> 已生成摘要。</div>' +
    '</div>' +
    (cards || '<div class="card empty"><div class="big">🤖</div><div>暂无案件类型，请先在「案件类型管理」中创建</div></div>');
};

window.editAgent = function (caseId) {
  const ct = DB.getCaseTypes().find((x) => x.id === caseId);
  if (!ct) return;
  let agents = DB.getAgents();
  let ag = agents.find((a) => a.id === caseId);
  if (!ag) { ag = { id: caseId, caseName: ct.name, prompts: {}, modelId: '' }; agents.push(ag); }
  ag.prompts = ag.prompts || {};
  ag.modelId = ag.modelId || '';
  state._agentForm = { caseId: caseId, agent: JSON.parse(JSON.stringify(ag)) };

  // 模型下拉（来自模型管理，仅列已启用的模型，其余标注停用）
  const models = DB.getModels();
  let modelOpts = '<option value="">— 未绑定模型 —</option>';
  models.forEach((m) => {
    modelOpts += '<option value="' + m.id + '" ' + (ag.modelId === m.id ? 'selected' : '') + '>' +
      esc(m.vendor + ' · ' + m.modelName) + (m.enabled ? '' : '（已停用）') + '</option>';
  });
  if (!models.length) modelOpts += '<option value="" disabled>请先在「模型管理」中添加模型</option>';

  const modelSelectHtml =
    '<div class="card" style="background:#f8fafc;box-shadow:none;border:1px solid var(--line);margin-bottom:18px;padding:16px">' +
      '<label class="field-label">绑定模型 <span class="req">*</span></label>' +
      '<select class="select" id="agent_model" style="max-width:420px">' + modelOpts + '</select>' +
      '<div class="field-hint">选择本案件类型智能体调用的大模型（在「模型管理」中维护）。</div>' +
    '</div>';

  let blocks = '';
  PROMPT_DEFS.forEach((p) => {
    blocks += '<div class="prompt-block">' +
      '<div class="prompt-head"><span class="pt-badge" style="background:' + p.color + '"></span><span class="pt-name">' + p.name + '</span><span class="pt-desc">' + p.desc + '</span></div>' +
      '<textarea class="textarea" style="min-height:110px" id="prompt_' + p.key + '" placeholder="请输入「' + p.name + '」的提示词…">' + esc(ag.prompts[p.key] || '') + '</textarea>' +
    '</div>';
  });

  openModal(
    '<div class="modal-head"><div class="modal-title">配置智能体提示词 · ' + esc(ct.name) + '</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' + modelSelectHtml + blocks + '</div>' +
    '<div class="modal-foot">' +
      '<button class="btn btn-ghost" onclick="closeModal()">取消</button>' +
      '<button class="btn btn-primary" onclick="saveAgent()">保存</button>' +
    '</div>',
    'lg'
  );
};
window.saveAgent = function () {
  const sf = state._agentForm;
  sf.agent.modelId = document.getElementById('agent_model').value;
  PROMPT_DEFS.forEach((p) => {
    sf.agent.prompts[p.key] = document.getElementById('prompt_' + p.key).value.trim();
  });
  let agents = DB.getAgents();
  const i = agents.findIndex((a) => a.id === sf.caseId);
  if (i >= 0) agents[i] = sf.agent;
  else agents.push(sf.agent);
  DB.setAgents(agents);
  closeModal();
  toast('已保存');
  render();
};

// ============================================================
// 6. 系统账号管理
// ============================================================
VIEWS.accounts = function () {
  const accounts = DB.getAccounts();
  let rows = '';
  accounts.forEach((a) => {
    rows += '<tr>' +
      '<td><b>' + esc(a.username) + '</b></td>' +
      '<td>' + esc(a.nickname) + '</td>' +
      '<td><span class="tag tag-brand">' + accountRoleName(a.role) + '</span></td>' +
      '<td>' + esc(a.phone) + '</td>' +
      '<td>' + esc(a.email) + '</td>' +
      '<td>' + esc(a.lastLogin) + '</td>' +
      '<td>' + accountStatusTag(a.status) + '</td>' +
      '<td class="td-actions">' +
        '<button class="btn btn-ghost btn-sm" onclick="editAccount(\'' + a.id + '\')">' + icon('edit') + '编辑</button>' +
        '<button class="btn btn-ghost btn-sm" onclick="resetPwd(\'' + a.id + '\')">' + icon('key') + '重置密码</button>' +
        (a.status === 'active'
          ? '<button class="btn btn-danger btn-sm" onclick="toggleAccount(\'' + a.id + '\')">停用</button>'
          : '<button class="btn btn-primary btn-sm" onclick="toggleAccount(\'' + a.id + '\')">启用</button>') +
      '</td>' +
    '</tr>';
  });

  return '' +
    '<div class="page-head">' +
      '<div><div class="page-title">系统账号管理</div><div class="page-desc">管理后台登录账号、角色与权限</div></div>' +
      '<div class="page-actions"><button class="btn btn-primary" onclick="addAccount()">' + icon('plus') + '新增账号</button></div>' +
    '</div>' +
    '<div class="card" style="padding:0">' +
      '<div class="table-wrap"><table><thead><tr><th>用户名</th><th>昵称</th><th>角色</th><th>手机号</th><th>邮箱</th><th>最近登录</th><th>状态</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-title">角色权限说明</div>' +
      '<div class="kv-list">' +
        ROLES.map((r) => '<div class="kv-row"><div class="kv-k" style="width:120px">' + esc(r.name) + '</div><div class="kv-v">' + esc(r.desc) + '</div></div>').join('') +
      '</div>' +
    '</div>';
};
window.toggleAccount = function (id) {
  const accounts = DB.getAccounts();
  const a = accounts.find((x) => x.id === id);
  if (a) { a.status = a.status === 'active' ? 'disabled' : 'active'; DB.setAccounts(accounts); toast('已更新'); render(); }
};
window.resetPwd = function (id) {
  const accounts = DB.getAccounts();
  const a = accounts.find((x) => x.id === id);
  if (a) { toast('已向 ' + a.username + ' 发送密码重置链接（演示）'); }
};
window.addAccount = function () { accountForm(null); };
window.editAccount = function (id) { accountForm(DB.getAccounts().find((x) => x.id === id)); };

function accountForm(a) {
  const isNew = !a;
  const p = a || { id: '', username: '', nickname: '', role: 'operator', phone: '', email: '', status: 'active', password: '' };
  openModal(
    '<div class="modal-head"><div class="modal-title">' + (isNew ? '新增账号' : '编辑账号') + '</div><button class="modal-close" onclick="closeModal()">×</button></div>' +
    '<div class="modal-body">' +
      '<div class="form-grid">' +
        '<div><label class="field-label">用户名 <span class="req">*</span></label><input class="input" id="ac_username" value="' + esc(p.username) + '" ' + (isNew ? '' : 'disabled') + '></div>' +
        '<div><label class="field-label">昵称</label><input class="input" id="ac_nickname" value="' + esc(p.nickname) + '"></div>' +
        '<div><label class="field-label">角色 <span class="req">*</span></label><select class="select" id="ac_role">' +
          ROLES.map((r) => '<option value="' + r.key + '" ' + (p.role === r.key ? 'selected' : '') + '>' + r.name + '</option>').join('') +
        '</select></div>' +
        '<div><label class="field-label">手机号</label><input class="input" id="ac_phone" value="' + esc(p.phone) + '"></div>' +
        '<div><label class="field-label">邮箱</label><input class="input" id="ac_email" value="' + esc(p.email) + '"></div>' +
        (isNew ? '<div><label class="field-label">初始密码 <span class="req">*</span></label><input class="input" id="ac_password" type="password" placeholder="至少 6 位"></div>' : '') +
      '</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveAccount(\'' + (isNew ? '' : p.id) + '\')">保存</button></div>',
    'md'
  );
}
window.saveAccount = function (id) {
  const username = document.getElementById('ac_username').value.trim();
  const nickname = document.getElementById('ac_nickname').value.trim();
  const role = document.getElementById('ac_role').value;
  const phone = document.getElementById('ac_phone').value.trim();
  const email = document.getElementById('ac_email').value.trim();
  if (!username) { toast('请填写用户名'); return; }
  const accounts = DB.getAccounts();
  if (!id) {
    const password = document.getElementById('ac_password').value.trim();
    if (password.length < 6) { toast('密码至少 6 位'); return; }
    accounts.push({ id: uid('A'), username, nickname: nickname || username, role, phone, email, status: 'active', lastLogin: '—', createdAt: nowStr() });
  } else {
    const a = accounts.find((x) => x.id === id);
    if (a) { a.nickname = nickname || a.username; a.role = role; a.phone = phone; a.email = email; }
  }
  DB.setAccounts(accounts);
  closeModal();
  toast('已保存');
  render();
};

// ============================================================
// 启动
// ============================================================
render();

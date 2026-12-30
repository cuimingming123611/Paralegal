// 主应用：视图渲染 + 交互 + 闭环数据

const views = {};
const afterRender = {};

// ============ 通用模板 ============
function navbar(title, opts) {
  opts = opts || {};
  const back = opts.back === false ? '' :
    '<div class="back" onclick="historyBack()">' + icon('back') + '</div>';
  const right = opts.right || '<div class="right"></div>';
  return '<div class="navbar">' + back + '<div class="title">' + esc(title) + '</div>' + right + '</div>';
}

function tabbar(active) {
  const tabs = [
    { key: 'home', label: '工作台', ic: 'home' },
    { key: 'leads', label: '线索', ic: 'leads' },
    { key: 'mine', label: '我的', ic: 'mine' },
  ];
  let html = '<div class="tabbar">';
  tabs.forEach((t) => {
    const act = t.key === active ? ' active' : '';
    html += '<div class="tab' + act + '" onclick="goLawyer(\'' + t.key + '\')">' + icon(t.ic) + '<span>' + t.label + '</span></div>';
  });
  html += '</div>';
  return html;
}

// 客户侧底部 tab：律师信息 / 咨询记录
function clientTabbar(active) {
  const tabs = [
    { key: 'info', label: '律师信息', ic: 'mine' },
    { key: 'records', label: '咨询记录', ic: 'leads' },
  ];
  let html = '<div class="tabbar">';
  tabs.forEach((t) => {
    const act = t.key === active ? ' active' : '';
    html += '<div class="tab' + act + '" onclick="goClientTab(\'' + t.key + '\')">' + icon(t.ic) + '<span>' + t.label + '</span></div>';
  });
  html += '</div>';
  return html;
}
function goClientTab(key) {
  if (key === 'records') go('client-records');
  else go('client-home');
}

function historyBack() {
  const map = {
    'client-home': 'client-home',
    'client-records': 'client-home',
    'client-record': 'client-records',
    'client-case': 'client-home',
    'client-intake': 'client-case',
    'client-chat': 'client-intake',
    'client-summary': 'client-chat',
    'client-success': 'client-home',
    'lawyer-lead': 'lawyer-leads',
    'lawyer-profile-edit': 'lawyer-mine',
    'lawyer-card-share': 'lawyer-mine',
  };
  go(map[state.route] || 'client-home');
}

// ============ 客户侧：律师主页 ============
views['client-home'] = function () {
  const l = LAWYER;
  const pf = getProfile();
  const showName = pf.name || l.name;
  const showFirm = pf.firm || l.firm;
  const showIntro = pf.intro || l.intro;
  const showPhoto = pf.photo;
  const showPhone = pf.phone || '';
  const acceptTypes = (pf.accept && pf.accept.length) ? pf.accept : ['劳动争议', '婚姻家事', '交通事故'];
  // 案型名 -> 咨询 key 映射（只有内置采集模板的案型才可点击进入咨询）
  const CASE_KEY_BY_NAME = { '劳动争议': 'labor', '婚姻家事': 'marriage', '交通事故': 'traffic' };
  // 擅长领域标签
  let fields = '';
  acceptTypes.forEach((t) => {
    const meta = CASE_TYPE_META[t] || { icon: 'contract', color: '#1d3a6e', bg: '#eef3fb' };
    const ck = CASE_KEY_BY_NAME[t];
    const click = ck ? ' onclick="onCasePick(\'' + ck + '\')"' : '';
    fields += '<div class="field-chip"' + click + '>' +
      '<span class="fc-ic" style="background:' + meta.bg + ';color:' + meta.color + '">' + icon(meta.icon) + '</span>' +
      '<span>' + esc(t) + '</span></div>';
  });
  const avatarHtml = showPhoto
    ? '<img class="poster-photo" src="' + showPhoto + '" alt="律师照片">'
    : '<div class="poster-photo poster-photo-fallback">' + esc(showName.charAt(0)) + '</div>';
  // 电话强制展示（后台会要求律师填写）
  const phoneHtml = '<a class="hero-phone" href="tel:' + esc(showPhone) + '" onclick="event.stopPropagation()">' + icon('tel') + esc(showPhone || '待补充') + '</a>';
  return '' +
    // ===== 海报头部 =====
    '<div class="hero hero-poster">' +
      '<div class="poster-inner">' +
        avatarHtml +
        '<div class="poster-id">' +
          '<div class="poster-name">' + esc(showName) + '</div>' +
          '<div class="poster-firm">' + icon('company') + esc(showFirm) + '</div>' +
          phoneHtml +
        '</div>' +
      '</div>' +
      '<div class="poster-badges">' +
        '<span class="poster-badge">' + icon('shield') + ' 执业律师</span>' +
        '<span class="poster-badge">' + icon('check') + ' 已身份核验</span>' +
      '</div>' +
    '</div>' +
    // ===== 主要办案领域 =====
    '<div class="card overlap-card">' +
      '<div class="section-title" style="margin-top:0">主要办案领域</div>' +
      '<div class="section-sub">主要办理以下类型案件，经验丰富</div>' +
      '<div class="field-chips">' + fields + '</div>' +
    '</div>' +
    // ===== 个人履历 =====
    '<div class="card">' +
      '<div class="section-title">个人履历</div>' +
      '<div class="intro-body">' + esc(showIntro) + '</div>' +
    '</div>' +
    '<div class="disclaimer">本页信息仅供了解律师专业背景。如需获得针对性的法律帮助，请点击下方按钮整理案情，律师将在 1 个工作日内与您联系。</div>' +
    '<div style="padding:0 16px 16px"><button class="btn btn-accent" onclick="startConsult()">立即咨询 · 免费整理案情</button></div>' +
    '<div style="padding:0 16px 24px;text-align:center"><span onclick="goLawyer(\'home\')" style="font-size:13px;color:#8a93a3;text-decoration:none;cursor:pointer">我是律师 · 进入工作台</span></div>' +
    clientTabbar('info');
};

// ============ 客户侧：咨询记录 ============
views['client-records'] = function () {
  // 客户视角的咨询记录：读取已提交的线索（按时间倒序）
  const leads = loadLeads();
  let list = '';
  if (!leads.length) {
    list = '<div class="card"><div class="empty" style="padding:40px 20px"><div class="big">📋</div><div class="muted">暂无咨询记录</div><div style="margin-top:12px"><button class="btn btn-primary" onclick="startConsult()">去咨询</button></div></div></div>';
  } else {
    list = '<div class="card" style="padding:0">';
    leads.forEach((l) => {
      const c = CASES[l.case];
      list += '<div class="lead-item" onclick="openClientRecord(\'' + l.id + '\')">' +
        '<div class="info"><div class="tt">' + esc(c ? c.name : l.case) + '咨询</div>' +
        '<div class="sub">' + esc(l.summary.one_line) + '</div></div>' +
        '<div class="right"><div class="time">' + esc(l.time) + '</div>' +
        '<span class="tag ' + statusTagClass(l.status) + '">' + statusText(l.status) + '</span></div></div>';
    });
    list += '</div>';
  }
  return navbar('咨询记录', { back: false }) +
    '<div class="section-head" style="padding:16px 16px 4px"><div class="t">我的咨询记录</div><div class="s" style="font-size:12px;color:var(--ink-3)">您提交过的咨询与案件整理记录</div></div>' +
    list +
    clientTabbar('records');
};

// ============ 客户侧：咨询记录详情 ============
views['client-record'] = function () {
  const leads = loadLeads();
  const l = leads.find((x) => x.id === state.currentLeadId);
  if (!l) { go('client-records'); return ''; }
  const c = CASES[l.case];
  const s = l.summary;
  const tab = state.clientRecordTab || 'summary';

  // ===== Tab1：案情摘要（仅案件概述，不含 AI 结论与建议） =====
  const evidenceHtml = (s.evidence && s.evidence.length)
    ? (Array.isArray(s.evidence) ? s.evidence.map((e) => '· ' + esc(e)).join('<br>') : esc(s.evidence))
    : '（暂无）';
  const followQHtml = (s.follow_questions && s.follow_questions.length) ? s.follow_questions.map((q) => '· ' + esc(q)).join('<br>') : '（暂无）';
  const summaryTab =
    '<div class="card">' +
      '<div class="section-title">案件概述</div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>一句话案情</div><div class="sb-body" style="color:var(--ink-2);font-size:13px">' + esc(s.one_line) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>关键时间线</div>' +
        '<ul class="timeline">' + (s.timeline || []).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>主要争议</div><div class="sb-body">' + esc(s.dispute) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>您的诉求</div><div class="sb-body">' + esc(s.demand) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>已有证据</div><div class="sb-body">' + evidenceHtml + '</div></div>' +
      '<div class="summary-block" style="margin-bottom:0"><div class="sb-title" style="color:var(--amber)"><span class="bar" style="background:var(--amber)"></span>待核实信息</div><div class="sb-body">' + esc(s.missing || '（暂无）') + '</div></div>' +
    '</div>';

  // ===== Tab2：主要信息 =====
  let formRows = '';
  const formData = l.formAnswers && l.formAnswers.length ? l.formAnswers : buildFormAnswersFallback(c, s);
  formData.forEach((f) => {
    formRows += '<div class="kv-row"><div class="kv-k">' + esc(f.label) + '</div><div class="kv-v">' + esc(f.value) + '</div></div>';
  });
  const mainTab =
    '<div class="card">' +
      '<div class="section-title">我填写的主要信息</div>' +
      '<div class="kv-list">' + formRows + '</div>' +
    '</div>';

  // ===== Tab3：补充信息 =====
  const followupData = l.followupQA && l.followupQA.length ? l.followupQA : buildFollowupFallback(c);
  let fuHtml = '';
  followupData.forEach((f) => {
    fuHtml += '<div class="fu-item"><div class="fu-q"><span class="fu-tag">AI 追问</span>' + esc(f.question) + '</div>' +
      '<div class="fu-a"><span class="fu-tag fu-tag-a">回答</span>' + esc(f.answer) + '</div></div>';
  });
  const extraTab =
    '<div class="card">' +
      '<div class="section-title">对话记录</div>' +
      fuHtml +
    '</div>';

  const tabs = [
    { key: 'summary', label: '案情摘要' },
    { key: 'main', label: '主要信息' },
    { key: 'extra', label: '补充信息' },
  ];
  let tabBar = '<div class="detail-tabs">';
  tabs.forEach((t) => {
    tabBar += '<div class="detail-tab' + (t.key === tab ? ' active' : '') + '" onclick="setClientRecordTab(\'' + t.key + '\')">' + t.label + '</div>';
  });
  tabBar += '</div>';
  const body = tab === 'summary' ? summaryTab : (tab === 'main' ? mainTab : extraTab);

  return navbar('咨询详情') +
    '<div class="card" style="padding:0">' +
      '<div style="padding:16px;border-bottom:1px solid var(--line)">' +
        '<div style="display:flex;align-items:center;gap:10px">' +
          '<span class="tag tag-brand">' + esc(c ? c.name : l.case) + '</span>' +
          '<span class="tag ' + statusTagClass(l.status) + '">' + statusText(l.status) + '</span></div>' +
        '<div style="font-size:17px;font-weight:700;margin-top:10px">' + esc(c ? c.name : l.case) + '咨询</div>' +
        '<div class="muted" style="font-size:13px">提交于 ' + esc(l.time) + '</div>' +
      '</div>' +
    '</div>' +
    tabBar +
    body;
};

function openClientRecord(id) { state.currentLeadId = id; state.clientRecordTab = 'summary'; go('client-record'); }
function setClientRecordTab(k) { state.clientRecordTab = k; render(); }

function caseTagClass(tag) {
  if (tag === '劳动') return 'tag-brand';
  if (tag === '婚姻') return 'tag-red';
  return 'tag-amber';
}

// ============ 客户侧：案型选择 ============
views['client-case'] = function () {
  let grid = '';
  Object.keys(CASES).forEach((k) => {
    const c = CASES[k];
    grid += '<div class="case-item" onclick="onCasePick(\'' + k + '\')">' +
      '<div class="ico" style="background:' + c.bg + ';color:' + c.color + '">' + icon(c.icon) + '</div>' +
      '<div class="nm">' + c.name + '</div>' +
      '<div class="ds">' + esc(c.desc) + '</div>' +
      '<div style="position:absolute;right:12px;top:16px;color:#c6cdd8">' + icon('arrow') + '</div>' +
    '</div>';
  });
  return navbar('选择案件类型') +
    '<div class="section-head"><div class="t">您想咨询哪类问题？</div></div>' +
    '<div class="muted" style="padding:0 16px 8px">选择后将由 AI 引导您整理案情，全程约 2 分钟。</div>' +
    '<div style="padding:4px 16px"><div class="case-grid">' + grid + '</div></div>' +
    '<div class="disclaimer">AI 仅用于辅助整理事实，不提供法律意见，不构成律师与您的委托关系。</div>';
};

function startConsult() { go('client-case'); }
function onCasePick(key) {
  if (!CASES[key]) { toast('该案型演示中暂未开放'); return; }
  state.intake = { caseKey: key, answers: {}, description: '', followupIndex: 0, followupAnswers: [], summary: null, contact: { name: '', phone: '' } };
  go('client-intake');
}

// ============ 客户侧：基本问题 ============
views['client-intake'] = function () {
  const c = CASES[state.intake.caseKey];
  const ans = state.intake.answers;
  let form = '';
  c.questions.forEach((q) => {
    let field = '';
    if (q.type === 'single' || q.type === 'multi') {
      let opts = '';
      q.options.forEach((o) => {
        const sel = isSelected(q, o) ? ' sel' : '';
        opts += '<div class="opt' + sel + '" onclick="pickOption(\'' + q.id + '\',\'' + esc(o) + '\',\'' + q.type + '\')">' + esc(o) + '</div>';
      });
      field = '<div class="opt-row">' + opts + '</div>';
    } else {
      const ph = q.placeholder || '';
      const val = ans[q.id] || '';
      const inputType = q.type === 'date' ? 'date' : (q.type === 'money' ? 'number' : 'text');
      field = '<input class="input" type="' + inputType + '" placeholder="' + esc(ph) + '" value="' + esc(val) + '" oninput="onText(\'' + q.id + '\',this.value)">';
    }
    form += '<div class="form-item">' +
      '<div class="label">' + esc(q.label) + (q.required ? '<span class="req">*</span>' : '') + '</div>' + field + '</div>';
  });
  const done = canProceedBasic(c);
  return navbar('案情整理') +
    '<div class="progress-wrap"><div class="progress-bar"><i style="width:20%"></i></div><div class="progress-txt">1/5 基本问题</div></div>' +
    '<div class="card">' + form + '</div>' +
    '<div style="padding:0 16px 16px"><button class="btn ' + (done ? 'btn-primary' : 'btn-disabled') + '" onclick="nextToDescribe()">' + (done ? '下一步 · 描述案情' : '请填写必答项') + '</button></div>';
};

function isSelected(q, o) {
  const v = state.intake.answers[q.id];
  if (q.type === 'multi') return Array.isArray(v) && v.indexOf(o) >= 0;
  return v === o;
}
function pickOption(qid, o, type) {
  const ans = state.intake.answers;
  if (type === 'multi') {
    let arr = ans[qid] || [];
    const i = arr.indexOf(o);
    if (i >= 0) arr.splice(i, 1); else arr.push(o);
    ans[qid] = arr;
  } else {
    ans[qid] = o;
  }
  state.intake.answers = ans;
  render();
}
function onText(qid, v) { state.intake.answers[qid] = v; }
function canProceedBasic(c) {
  return c.questions.every((q) => {
    if (!q.required) return true;
    const v = state.intake.answers[q.id];
    if (q.type === 'multi') return Array.isArray(v) && v.length > 0;
    return v != null && String(v).trim() !== '';
  });
}
function nextToDescribe() {
  if (!canProceedBasic(CASES[state.intake.caseKey])) { toast('请先填写必答项'); return; }
  go('client-describe');
}

// ============ 客户侧：自然语言描述 ============
views['client-describe'] = function () {
  const c = CASES[state.intake.caseKey];
  const val = state.intake.description;
  return navbar('描述案情') +
    '<div class="progress-wrap"><div class="progress-bar"><i style="width:40%"></i></div><div class="progress-txt">2/5 案情描述</div></div>' +
    '<div class="card">' +
      '<div class="label" style="font-weight:600;margin-bottom:8px">请用几句话描述您的情况</div>' +
      '<div class="muted" style="margin-bottom:10px">' + esc(c.guide) + '</div>' +
      '<textarea class="textarea" placeholder="例如：我 2021 年入职，公司一直没签劳动合同，上个月被口头辞退，还欠两个月工资没发……" oninput="state.intake.description=this.value">' + esc(val) + '</textarea>' +
    '</div>' +
    '<div style="padding:0 16px 16px"><button class="btn btn-primary" onclick="go(\'client-chat\')">下一步 · AI 补充追问</button></div>';
};

// ============ 客户侧：AI 追问（聊天） ============
views['client-chat'] = function () {
  const c = CASES[state.intake.caseKey];
  const fu = state.intake.followupAnswers;
  const idx = state.intake.followupIndex;
  let msgs = '';
  msgs += '<div class="msg ai"><div class="ai-ico">AI</div><div class="bubble">' + esc(c.guide) + '</div></div>';
  for (let i = 0; i < idx && i < c.followups.length; i++) {
    msgs += '<div class="msg ai"><div class="ai-ico">AI</div><div class="bubble">' + esc(c.followups[i]) + '</div></div>';
    if (fu[i]) msgs += '<div class="msg user"><div class="bubble">' + esc(fu[i]) + '</div></div>';
  }
  const finished = idx >= c.followups.length;
  let typing = '';
  if (!finished) typing = '<div class="msg ai"><div class="ai-ico">AI</div><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div></div>';
  const inputBar = finished ? '' :
    '<div class="chat-input-bar">' +
      '<input class="input" id="chatInput" placeholder="输入您的回答，或点「跳过」">' +
      '<div class="send" onclick="sendFollowup()">' + icon('send') + '</div>' +
    '</div>';
  return navbar('AI 补充追问') +
    '<div class="progress-wrap"><div class="progress-bar"><i style="width:60%"></i></div><div class="progress-txt">3/5 补充追问</div></div>' +
    '<div class="disclaimer">AI 只围绕当前案型收集事实，一次问一个问题；回答「不知道」或跳过均可。</div>' +
    '<div class="chat-area">' + msgs + typing + '</div>' +
    '<div style="padding:0 16px 12px;display:flex;gap:10px">' +
      (finished
        ? '<button class="btn btn-primary" onclick="go(\'client-summary\')">生成案情摘要</button>'
        : '<button class="btn btn-ghost btn-sm" style="flex:1" onclick="skipFollowup()">跳过本题</button>' +
          '<button class="btn btn-primary btn-sm" style="flex:1" onclick="finishFollowup()">信息已充分，生成摘要</button>') +
    '</div>' + inputBar;
};
afterRender['client-chat'] = function () {
  const el = document.getElementById('chatInput');
  if (el) {
    el.focus();
    el.onkeydown = function (e) { if (e.key === 'Enter') sendFollowup(); };
  }
};
function sendFollowup() {
  const el = document.getElementById('chatInput');
  if (!el || !el.value.trim()) { toast('请输入回答或点「跳过」'); return; }
  state.intake.followupAnswers[state.intake.followupIndex] = el.value.trim();
  state.intake.followupIndex++;
  render();
}
function skipFollowup() {
  state.intake.followupAnswers[state.intake.followupIndex] = '（跳过）';
  state.intake.followupIndex++;
  render();
}
function finishFollowup() {
  const c = CASES[state.intake.caseKey];
  state.intake.followupIndex = c.followups.length;
  go('client-summary');
}

// ============ 客户侧：摘要 + 直接提交 ============
views['client-summary'] = function () {
  const c = CASES[state.intake.caseKey];
  const ans = state.intake.answers;
  const s = buildSummary(c, ans);
  state.intake.summary = s;
  const ct = state.intake.contact;
  const ok = ct.name.trim() && /^1\d{10}$/.test(ct.phone.trim());
  return navbar('生成案情摘要') +
    '<div class="card">' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>一句话案情</div><div class="sb-body">' + esc(s.one_line) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>关键时间线</div><ul class="timeline">' +
        s.timeline.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>主要争议</div><div class="sb-body">' + esc(s.dispute) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>您的诉求</div><div class="sb-body">' + esc(s.demand) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>已有证据</div><div class="sb-body">' + esc(s.evidence) + '</div></div>' +
      '<div class="summary-block" style="margin-bottom:0"><div class="sb-title" style="color:var(--amber)"><span class="bar" style="background:var(--amber)"></span>待核实信息</div><div class="sb-body">' + esc(s.missing) + '</div></div>' +
    '</div>' +
    '<div class="card flat" style="padding:14px;display:flex;gap:8px;align-items:flex-start;color:var(--ink-2);font-size:13px">' +
      '<span style="color:var(--accent);flex-shrink:0">' + icon('edit') + '</span>' +
      '<div>以上由 AI 根据您的描述整理，AI 内容仅作辅助，不构成法律意见。填写联系方式后即可提交给律师。</div></div>' +
    '<div class="card">' +
      '<div class="form-item" style="margin-bottom:12px"><div class="label">您的称呼 <span class="req">*</span></div>' +
        '<input class="input" placeholder="例如：王先生" value="' + esc(ct.name) + '" oninput="onContactName(this.value)"></div>' +
      '<div class="form-item" style="margin-bottom:0"><div class="label">联系电话 <span class="req">*</span></div>' +
        '<input class="input" type="tel" placeholder="用于律师与您联系" maxlength="11" value="' + esc(ct.phone) + '" oninput="onContactPhone(this.value)"></div>' +
    '</div>' +
    '<div class="card flat" style="padding:14px">' +
      '<div style="display:flex;gap:8px;align-items:flex-start;color:var(--ink-2);font-size:13px">' +
        '<span style="color:var(--green);flex-shrink:0">' + icon('check') + '</span>' +
        '<div>提交即表示您同意：信息仅提交给 <b>' + esc(LAWYER.name) + '</b>（' + esc(LAWYER.firm) + '）用于案件初步沟通；提交不构成委托关系。</div>' +
      '</div>' +
    '</div>' +
    '<div style="padding:0 16px 16px"><button id="submitLeadBtn" class="btn ' + (ok ? 'btn-accent' : 'btn-disabled') + '" onclick="submitLead()">' + (ok ? '提交给律师' : '请填写称呼与手机号') + '</button></div>';
};

function buildSummary(c, ans) {
  if (c.key === 'labor') {
    return {
      one_line: '入职后未签书面劳动合同，被口头辞退并拖欠工资，希望追索各项赔偿。',
      timeline: ['入职时间：' + (ans.q3 || '待补充'), '劳动合同：' + (ans.q4 || '待补充'), '离职状态：' + (ans.q6 || '待补充'), '已确认拖欠工资问题'],
      dispute: '未签书面劳动合同的二倍工资差额，以及解除的合法性。',
      demand: (ans.q7 && ans.q7.length ? ans.q7.join('、') : '追索劳动报酬与赔偿') + '。',
      evidence: '待补充（工资流水、考勤、解除通知等，请律师沟通时确认）。',
      missing: '公司解除的具体理由、入职登记情况需进一步核实。',
      conclusion: '本案涉及未签劳动合同的二倍工资差额与违法解除赔偿，事实相对清晰，关键在于证据固定与仲裁时效。',
      advice: '1. 尽快整理工资流水、考勤等证明劳动关系的材料；2. 确认解除是否书面、是否保留辞退记录；3. 注意 1 年仲裁时效，及时申请劳动仲裁。',
    };
  }
  if (c.key === 'marriage') {
    return {
      one_line: '婚姻关系存续中育有子女，现欲离婚，双方对子女抚养与财产分割有分歧。',
      timeline: ['结婚登记：' + (ans.q1 || '待补充'), '分居情况：' + (ans.q2 || '待补充'), '离婚意愿：' + (ans.q3 || '待补充')],
      dispute: '未成年子女抚养权归属与共同财产分割比例。',
      demand: (ans.q6 && ans.q6.length ? ans.q6.join('、') : '离婚及权益保障') + '。',
      evidence: '待补充（结婚证、财产凭证等）。',
      missing: '是否存在共同债务、子女实际照顾情况需进一步核实。',
      conclusion: '案件聚焦抚养权与财产分割，建议以调解或协议方式优先解决，降低对抗与诉讼成本。',
      advice: '1. 梳理子女实际照料情况与相关证据；2. 理清房产出资与还贷来源；3. 排查夫妻共同债务，防范离婚后追偿。',
    };
  }
  return {
    one_line: '机动车事故中责任已认定，因伤情与赔偿金额产生争议。',
    timeline: ['事故时间：' + (ans.q1 || '待补充'), '身份：' + (ans.q2 || '待补充'), '责任认定：' + (ans.q3 || '待补充'), '受伤：' + (ans.q4 || '待补充')],
    dispute: '责任比例及各项赔偿标准。',
    demand: (ans.q6 && ans.q6.length ? ans.q6.join('、') : '合理赔偿') + '。',
    evidence: '待补充（责任认定书、医疗票据等）。',
    missing: '伤情恢复与后续治疗、伤残鉴定情况需进一步核实。',
    conclusion: '责任认定已明确，争议集中在赔偿金额，建议通过伤残鉴定固定损失后与保险公司协商或诉讼。',
    advice: '1. 及时申请伤残鉴定，明确赔偿基数；2. 整理医疗费、误工证明等票据；3. 协商不成时在法定时效内起诉。',
  };
}

// ============ 客户侧：联系方式与授权（已合并进摘要页，此视图保留为空以防引用） ============
// 联系方式填写已合并到 client-summary，提交按钮直接调用 submitLead()

// 联系方式输入时更新状态并重渲染，使提交按钮实时切换可用态
function onContactName(v) { state.intake.contact.name = v; refreshSubmitBtn(); }
function onContactPhone(v) { state.intake.contact.phone = v; refreshSubmitBtn(); }
function refreshSubmitBtn() {
  const ct = state.intake.contact;
  const ok = ct.name.trim() && /^1\d{10}$/.test(ct.phone.trim());
  const btn = document.getElementById('submitLeadBtn');
  if (btn) {
    btn.className = 'btn ' + (ok ? 'btn-accent' : 'btn-disabled');
    btn.textContent = ok ? '提交给律师' : '请填写称呼与手机号';
  }
}
function submitLead() {
  const ct = state.intake.contact;
  if (!ct.name.trim() || !/^1\d{10}$/.test(ct.phone.trim())) { toast('请填写正确的称呼与手机号'); return; }
  const c = CASES[state.intake.caseKey];
  const s = state.intake.summary;
  // 表单填写信息（问题标签 + 答案），供「主要信息」tab 展示
  const formAnswers = c.questions.map((q) => ({ label: q.label, value: formatAnswer(q, state.intake.answers[q.id]) }));
  // AI 追问的问答（问题 + 答案），供「补充信息」tab 展示
  const followupQA = c.followups.map((q, i) => ({ question: q, answer: state.intake.followupAnswers[i] || '（未回答）' }));
  // 写入闭环数据
  const leads = loadLeads();
  const lead = {
    id: 'L' + Date.now(),
    name: ct.name.trim(),
    phone: ct.phone.trim().replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2'),
    case: c.key,
    status: 'submitted',
    time: nowStr(),
    channel: '公众号',
    unread: true,
    summary: s,
    formAnswers: formAnswers,
    followupQA: followupQA,
    transcript: [
      { role: 'assistant', text: c.guide },
      { role: 'user', text: state.intake.description || '（未填写详细描述）' },
    ],
  };
  leads.unshift(lead);
  saveLeads(leads);
  go('client-success');
}

// 把表单答案格式化为可展示文本（multi 数组转顿号连接，date/money 保留原值）
function formatAnswer(q, v) {
  if (v == null || v === '') return '（未填写）';
  if (Array.isArray(v)) return v.length ? v.join('、') : '（未填写）';
  return String(v);
}
function nowStr() {
  const d = new Date();
  const p = (n) => (n < 10 ? '0' + n : '' + n);
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

// ============ 客户侧：提交成功 ============
views['client-success'] = function () {
  return navbar('提交成功', { back: false }) +
    '<div style="text-align:center;padding:48px 24px">' +
      '<div style="width:72px;height:72px;border-radius:50%;background:var(--green-bg);color:var(--green);display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:36px">' + icon('check') + '</div>' +
      '<div style="font-size:20px;font-weight:700">已成功提交给' + esc(LAWYER.name) + '</div>' +
      '<div class="muted" style="margin-top:10px">律师将在 1 个工作日内与您联系，请保持电话畅通。</div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="muted" style="text-align:center">接下来您可以：</div>' +
      '<div style="margin-top:14px;display:flex;gap:10px">' +
        '<button class="btn btn-ghost" style="flex:1" onclick="toast(\'演示：可返回继续体验\')">查看提交记录</button>' +
        '<button class="btn btn-primary" style="flex:1" onclick="go(\'client-home\')">返回律师主页</button>' +
      '</div>' +
    '</div>' +
    '<div style="padding:0 16px"><div class="card flat" style="padding:14px"><div class="muted" style="text-align:center">' +
      '演示提示：切换到「律师工作台」查看刚提交的线索 —— <a href="javascript:goLawyer(\'leads\')" style="color:var(--brand)">立即查看</a></div></div></div>';
};

// ============ 律师侧：工作台 ============
views['lawyer-home'] = function () {
  const leads = loadLeads();
  const pending = leads.filter((l) => l.status === 'submitted').length;
  const total = leads.length;
  return navbar('工作台', { back: false }) +
    '<div style="padding:16px 16px 4px"><div style="font-size:18px;font-weight:700">早上好，' + esc(LAWYER.name) + '</div>' +
    '<div class="muted">今天是 ' + nowStr() + '，您有 <b style="color:var(--red)">' + pending + '</b> 条待处理线索</div></div>' +
    '<div class="card" style="padding:0;overflow:hidden">' +
      '<div class="stat-cards" style="padding:14px;grid-template-columns:repeat(2,1fr)">' +
        '<div class="stat-card" style="box-shadow:none;background:var(--brand-soft)" onclick="goLawyer(\'leads\')">' +
          '<div class="v"><b>' + pending + '</b></div><div class="k">待处理线索</div></div>' +
        '<div class="stat-card" style="box-shadow:none;background:var(--accent-soft)" onclick="goLawyer(\'leads\')">' +
          '<div class="v"><b>' + total + '</b></div><div class="k">全部线索</div></div>' +
      '</div>' +
      '<div style="padding:14px;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:center">' +
        '<div><div class="muted" style="font-size:12px">本月新增线索额度</div><div style="font-weight:600">12 / 100</div></div>' +
        '<div style="width:100px;height:8px;background:#e6ebf2;border-radius:999px;overflow:hidden"><i style="display:block;width:12%;height:100%;background:var(--brand)"></i></div>' +
      '</div>' +
    '</div>' +
    '<div class="section-head"><div class="t">最近线索</div><div class="more" onclick="goLawyer(\'leads\')">全部 ' + icon('arrow') + '</div></div>' +
    recentLeadsHtml(leads) +
    '<div class="section-head"><div class="t">快捷操作</div></div>' +
    '<div class="card" style="padding:0">' +
      '<div class="lead-item" onclick="go(\'lawyer-card-share\')"><div class="info"><div class="tt">分享我的主页</div><div class="sub">分享小程序 · 客户直接看到主页</div></div>' + icon('qr', '') + '</div>' +
    '</div>' +
    tabbar('home');
};

function recentLeadsHtml(leads) {
  if (!leads.length) return '<div class="card"><div class="empty" style="padding:24px"><div class="muted">暂无线索</div></div></div>';
  const list = leads.slice(0, 3);
  let html = '<div class="card" style="padding:0">';
  list.forEach((l) => {
    html += '<div class="lead-item" onclick="openLead(\'' + l.id + '\')">' +
      (l.unread ? '<div class="unread-dot"></div>' : '<div style="width:8px;flex-shrink:0"></div>') +
      '<div class="info"><div class="tt">' + esc(l.name) + ' · ' + esc(CASES[l.case].name) + '</div>' +
      '<div class="sub">' + esc(l.summary.one_line) + '</div></div>' +
      '<div class="right"><div class="time">' + esc(l.time.split(' ')[1]) + '</div>' +
      '<span class="tag ' + statusTagClass(l.status) + '">' + statusText(l.status) + '</span></div></div>';
  });
  html += '</div>';
  return html;
}

function statusText(s) {
  const m = { submitted: '待处理', processed: '已处理' };
  return m[s] || s;
}
function statusTagClass(s) {
  if (s === 'submitted') return 'tag-red';
  if (s === 'processed') return 'tag-green';
  return 'tag-gray';
}

// ============ 律师侧：线索列表 ============
views['lawyer-leads'] = function () {
  const leads = loadLeads();
  const filter = state.leadFilter || 'all';
  const filters = [
    { key: 'all', label: '全部' },
    { key: 'submitted', label: '待处理' },
    { key: 'processed', label: '已处理' },
  ];
  let chips = '';
  filters.forEach((f) => {
    chips += '<div class="chip' + (f.key === filter ? ' sel' : '') + '" onclick="setLeadFilter(\'' + f.key + '\')">' + f.label + '</div>';
  });
  const filtered = filter === 'all' ? leads : leads.filter((l) => l.status === filter);
  let list = '';
  if (!filtered.length) list = '<div class="card"><div class="empty" style="padding:32px"><div class="big">📋</div><div class="muted">该状态下暂无线索</div></div></div>';
  else {
    list = '<div class="card" style="padding:0">';
    filtered.forEach((l) => {
      list += '<div class="lead-item" onclick="openLead(\'' + l.id + '\')">' +
        (l.unread ? '<div class="unread-dot"></div>' : '<div style="width:8px;flex-shrink:0"></div>') +
        '<div class="info"><div class="tt">' + esc(l.name) + ' · ' + esc(CASES[l.case].name) + '</div>' +
        '<div class="sub">' + esc(l.channel) + ' · ' + esc(l.summary.one_line) + '</div></div>' +
        '<div class="right"><div class="time">' + esc(l.time) + '</div>' +
        '<span class="tag ' + statusTagClass(l.status) + '">' + statusText(l.status) + '</span></div></div>';
    });
    list += '</div>';
  }
  return navbar('线索管理', { back: false }) +
    '<div class="chips">' + chips + '</div>' + list + tabbar('leads');
};
function setLeadFilter(k) { state.leadFilter = k; render(); }

// ============ 律师侧：线索详情 ============
views['lawyer-lead'] = function () {
  const leads = loadLeads();
  const l = leads.find((x) => x.id === state.currentLeadId);
  if (!l) { go('lawyer-leads'); return ''; }
  // 标记已读
  if (l.unread) { l.unread = false; saveLeads(leads); }
  const c = CASES[l.case];
  const s = l.summary;
  const tab = state.leadDetailTab || 'summary';

  // ===== Tab1：案情摘要（AI 梳理 + 结论建议） =====
  const evidenceHtml = (s.evidence && s.evidence.length)
    ? (Array.isArray(s.evidence) ? s.evidence.map((e) => '· ' + esc(e)).join('<br>') : esc(s.evidence))
    : '（暂无）';
  const followQHtml = (s.follow_questions && s.follow_questions.length) ? s.follow_questions.map((q) => '· ' + esc(q)).join('<br>') : '（暂无）';
  const conclusionHtml = s.conclusion ? s.conclusion : '（AI 尚未生成结论，请补充沟通后完善）';
  const adviceHtml = s.advice ? s.advice : '（暂无建议）';
  const summaryTab =
    '<div class="card">' +
      '<div class="section-title">案件概述</div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>一句话案情</div><div class="sb-body" style="color:var(--ink-2);font-size:13px">' + esc(s.one_line) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>关键时间线</div>' +
        '<ul class="timeline">' + (s.timeline || []).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>主要争议</div><div class="sb-body">' + esc(s.dispute) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>客户诉求</div><div class="sb-body">' + esc(s.demand) + '</div></div>' +
      '<div class="summary-block"><div class="sb-title"><span class="bar"></span>已有证据</div><div class="sb-body">' + evidenceHtml + '</div></div>' +
      '<div class="summary-block" style="margin-bottom:0"><div class="sb-title" style="color:var(--amber)"><span class="bar" style="background:var(--amber)"></span>首次沟通需确认</div><div class="sb-body">' + followQHtml + '</div></div>' +
    '</div>' +
    '<div class="card conclusion-card">' +
      '<div class="sb-title" style="color:var(--brand)"><span class="bar" style="background:var(--brand)"></span>AI 分析结论</div>' +
      '<div class="sb-body" style="color:var(--ink);font-size:14px;line-height:1.7">' + esc(conclusionHtml) + '</div>' +
    '</div>' +
    '<div class="card advice-card">' +
      '<div class="sb-title" style="color:var(--green)"><span class="bar" style="background:var(--green)"></span>处理建议</div>' +
      '<div class="sb-body" style="color:var(--ink-2);font-size:13px;line-height:1.7;white-space:pre-line">' + esc(adviceHtml) + '</div>' +
    '</div>';

  // ===== Tab2：主要信息（表单填写内容） =====
  let formRows = '';
  const formData = l.formAnswers && l.formAnswers.length ? l.formAnswers : buildFormAnswersFallback(c, s);
  formData.forEach((f) => {
    formRows += '<div class="kv-row"><div class="kv-k">' + esc(f.label) + '</div><div class="kv-v">' + esc(f.value) + '</div></div>';
  });
  const mainTab =
    '<div class="card">' +
      '<div class="section-title">用户填写的主要信息</div>' +
      '<div class="kv-list">' + formRows + '</div>' +
    '</div>';

  // ===== Tab3：补充信息（规划记录） =====
  const followupData = l.followupQA && l.followupQA.length ? l.followupQA : buildFollowupFallback(c);
  let fuHtml = '';
  followupData.forEach((f) => {
    fuHtml += '<div class="fu-item"><div class="fu-q"><span class="fu-tag">AI 追问</span>' + esc(f.question) + '</div>' +
      '<div class="fu-a"><span class="fu-tag fu-tag-a">回答</span>' + esc(f.answer) + '</div></div>';
  });
  const extraTab =
    '<div class="card">' +
      '<div class="section-title">对话记录</div>' +
      fuHtml +
    '</div>';

  // 顶部信息卡
  let actions = '';
  const next = nextStatus(l.status);
  if (next) {
    actions = '<div style="padding:0 16px 16px"><button class="btn btn-primary" onclick="advanceLead()">标记为「' + statusText(next) + '」</button></div>';
  } else {
    actions = '<div style="padding:0 16px 16px"><button class="btn btn-ghost" onclick="toast(\'该线索已完成处理\')">已处理完成</button></div>';
  }

  const tabs = [
    { key: 'summary', label: '案情摘要' },
    { key: 'main', label: '主要信息' },
    { key: 'extra', label: '补充信息' },
  ];
  let tabBar = '<div class="detail-tabs">';
  tabs.forEach((t) => {
    tabBar += '<div class="detail-tab' + (t.key === tab ? ' active' : '') + '" onclick="setLeadDetailTab(\'' + t.key + '\')">' + t.label + '</div>';
  });
  tabBar += '</div>';
  const body = tab === 'summary' ? summaryTab : (tab === 'main' ? mainTab : extraTab);

  return navbar('线索详情') +
    '<div class="card" style="padding:0">' +
      '<div style="padding:16px;border-bottom:1px solid var(--line)">' +
        '<div style="display:flex;align-items:center;gap:10px">' +
          '<span class="tag ' + statusTagClass(l.status) + '">' + statusText(l.status) + '</span>' +
          '<span class="tag tag-brand">' + esc(c.name) + '</span>' +
          '<span class="tag tag-gray">' + esc(l.channel) + '</span></div>' +
        '<div style="font-size:18px;font-weight:700;margin-top:10px">' + esc(l.name) + '</div>' +
        '<div class="muted" style="font-size:13px">' + esc(l.phone) + ' · 提交于 ' + esc(l.time) + '</div>' +
        '<div style="margin-top:10px;display:flex;gap:10px">' +
          '<button class="btn btn-ghost btn-sm" style="flex:1" onclick="toast(\'演示：拨打 ' + esc(l.phone) + '\')">' + icon('phone') + ' 联系</button>' +
          '<button class="btn btn-ghost btn-sm" style="flex:1" onclick="toast(\'演示：联系方式已脱敏\')">复制电话</button></div>' +
      '</div>' +
    '</div>' +
    tabBar +
    body +
    actions;
};

function setLeadDetailTab(k) { state.leadDetailTab = k; render(); }

// 无 formAnswers 时的兜底：用案型问题模板 + summary 拼接（兼容旧数据）
function buildFormAnswersFallback(c, s) {
  const rows = (c.questions || []).map((q) => ({ label: q.label, value: '（见案情摘要）' }));
  rows.push({ label: '案情概要', value: s.one_line });
  return rows;
}
function buildFollowupFallback(c) {
  return (c.followups || []).map((q) => ({ question: q, answer: '（未记录）' }));
}

function nextStatus(s) {
  const order = ['submitted', 'processed'];
  const i = order.indexOf(s);
  return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
}
function advanceLead() {
  const leads = loadLeads();
  const l = leads.find((x) => x.id === state.currentLeadId);
  const next = nextStatus(l.status);
  if (next) { l.status = next; saveLeads(leads); }
  render();
}
function openLead(id) { state.currentLeadId = id; go('lawyer-lead'); }

// ============ 律师侧：我的 ============
views['lawyer-mine'] = function () {
  const pf = getProfile();
  const avatarHtml = pf.photo
    ? '<img class="avatar-img" style="width:44px;height:44px" src="' + pf.photo + '" alt="律师头像">'
    : '<div class="avatar" style="width:44px;height:44px">' + esc((pf.name || LAWYER.name).charAt(0)) + '</div>';
  return navbar('我的', { back: false }) +
    '<div class="card" style="padding:0">' +
      '<div class="lead-item" style="cursor:default">' + avatarHtml +
        '<div class="info"><div class="tt">' + esc(pf.name || LAWYER.name) + '</div><div class="sub">' + esc(pf.firm || LAWYER.firm) + ' · ' + esc(LAWYER.city) + '</div></div>' +
        '<span class="tag tag-green">已认证</span></div>' +
    '</div>' +
    '<div class="card" style="padding:0">' +
      '<div class="lead-item" onclick="go(\'lawyer-profile-edit\')"><div class="info"><div class="tt">我的主页</div><div class="sub">照片 · 资料 · 履历 · 可接案型</div></div>' + icon('arrow', '') + '</div>' +
      '<div class="lead-item" onclick="go(\'lawyer-card-share\')"><div class="info"><div class="tt">名片分享</div><div class="sub">分享小程序 · 客户直接看到主页</div></div>' + icon('arrow', '') + '</div>' +
      '<div class="lead-item" onclick="toast(\'演示：订阅中心\')"><div class="info"><div class="tt">订阅中心</div><div class="sub">当前：标准版 ¥39.9/月</div></div>' + icon('arrow', '') + '</div>' +
      '<div class="lead-item" onclick="toast(\'演示：身份核验\')"><div class="info"><div class="tt">身份核验</div><div class="sub">已通过 · 查看详情</div></div>' + icon('arrow', '') + '</div>' +
    '</div>' +
    '<div style="padding:16px;text-align:center"><div class="muted" onclick="switchToClient()" style="text-decoration:underline">切换为客户视角查看主页 ›</div></div>' +
    tabbar('mine');
};
function switchToClient() { go('client-home'); }

// ============ 律师侧：名片分享 ============
views['lawyer-card-share'] = function () {
  const pf = getProfile();
  const showName = pf.name || LAWYER.name;
  const showFirm = pf.firm || LAWYER.firm;
  const showIntro = pf.intro || LAWYER.intro;
  const showPhone = pf.phone || '';
  const acceptTypes = (pf.accept && pf.accept.length) ? pf.accept : ['劳动争议', '婚姻家事', '交通事故'];
  const avatarHtml = pf.photo
    ? '<img class="share-card-photo" src="' + pf.photo + '" alt="律师照片">'
    : '<div class="share-card-photo share-card-photo-fallback">' + esc(showName.charAt(0)) + '</div>';
  let fields = '';
  acceptTypes.forEach((t) => {
    const meta = CASE_TYPE_META[t] || { icon: 'contract', color: '#1d3a6e', bg: '#eef3fb' };
    fields += '<span class="share-chip"><span class="sc-ic" style="background:' + meta.bg + ';color:' + meta.color + '">' + icon(meta.icon) + '</span>' + esc(t) + '</span>';
  });
  return navbar('名片分享') +
    '<div class="share-intro">' +
      '<div class="share-title">把主页装进名片，一键分享给客户</div>' +
      '<div class="share-sub">客户打开后，直接看到您的律师信息主页，可一键致电或在线咨询</div>' +
    '</div>' +
    // ===== 名片分享卡片（微信小程序分享卡片样式） =====
    '<div class="share-card">' +
      '<div class="share-card-top">' +
        avatarHtml +
        '<div class="share-card-id">' +
          '<div class="share-card-name">' + esc(showName) + '</div>' +
          '<div class="share-card-firm">' + icon('company') + esc(showFirm) + '</div>' +
          '<div class="share-card-phone">' + icon('tel') + esc(showPhone || '待补充') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="share-card-fields">' + fields + '</div>' +
      '<div class="share-card-intro">' + esc(showIntro) + '</div>' +
      '<div class="share-card-foot">' +
        '<div class="share-qr">' + icon('qr') + '<div class="share-qr-tip">扫码查看主页</div></div>' +
        '<div class="share-foot-txt">' +
          '<div class="share-foot-t1">' + esc(showName) + '律师主页</div>' +
          '<div class="share-foot-t2">长按识别 · 或点击下方预览客户所见</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div style="padding:4px 16px 12px"><button class="btn btn-accent" onclick="shareCard()">' + icon('share', 'btn-ic') + '分享小程序给客户</button></div>' +
    '<div style="padding:0 16px 24px;text-align:center"><span onclick="previewClientHome()" style="font-size:13px;color:#1d3a6e;cursor:pointer;text-decoration:underline">预览客户所见的律师主页 ›</span></div>' +
    tabbar('mine');
};

function shareCard() {
  if (typeof navigator !== 'undefined' && navigator.share) {
    navigator.share({ title: getProfile().name + '律师', text: '您好，我是' + getProfile().name + '律师，这是我的主页，欢迎咨询。', url: location.href.split('#')[0] + '#client-home' })
      .catch(() => {});
    toast('已唤起系统分享');
  } else {
    toast('已生成分享卡片（演示）');
  }
}
function previewClientHome() { go('client-home'); }

// ============ 律师侧：我的主页（编辑 + 装扮） ============
const ACCEPT_CASE_TYPES = ['劳动争议', '婚姻家事', '交通事故', '合同纠纷', '民间借贷', '公司法务'];

function getProfile() {
  if (state.profile) return state.profile;
  // 从 localStorage 读取，否则用演示律师默认值初始化
  try {
    const raw = localStorage.getItem('lvjian_profile');
    if (raw) { const p = JSON.parse(raw); if (p) { state.profile = p; return p; } }
  } catch (e) {}
  state.profile = {
    photo: '',                                // base64 照片
    name: LAWYER.name,
    phone: '',
    firm: LAWYER.firm,
    intro: LAWYER.intro,
    accept: ['劳动争议', '婚姻家事', '交通事故', '合同纠纷'],
  };
  return state.profile;
}

views['lawyer-profile-edit'] = function () {
  const p = getProfile();
  let accOpts = '';
  ACCEPT_CASE_TYPES.forEach((t) => {
    const on = p.accept.indexOf(t) >= 0;
    accOpts += '<div class="opt' + (on ? ' sel' : '') + '" onclick="toggleAcceptType(\'' + esc(t) + '\')">' + esc(t) + '</div>';
  });
  const photoHtml = p.photo
    ? '<img class="photo-preview" src="' + p.photo + '" alt="律师照片">'
    : '<div class="photo-placeholder">' + icon('mine') + '</div>';
  return navbar('我的主页') +
    '<div class="card">' +
      '<div class="form-item" style="text-align:center">' +
        '<div class="label" style="justify-content:center">律师照片</div>' +
        '<label class="photo-upload" onclick="pickPhoto()">' + photoHtml +
          '<div class="photo-tip">点击上传照片</div></label>' +
        '<input type="file" id="photoInput" accept="image/*" style="display:none" onchange="onPhotoChange(this)">' +
      '</div>' +
      '<div class="form-item"><div class="label">姓名 <span class="req">*</span></div>' +
        '<input class="input" id="pfName" placeholder="例如：林律师" value="' + esc(p.name) + '" oninput="state.profile.name=this.value"></div>' +
      '<div class="form-item"><div class="label">联系电话 <span class="req">*</span></div>' +
        '<input class="input" id="pfPhone" type="tel" maxlength="11" placeholder="用于客户联系，展示在主页" value="' + esc(p.phone) + '" oninput="state.profile.phone=this.value"></div>' +
      '<div class="form-item"><div class="label">律所名称</div>' +
        '<input class="input" id="pfFirm" placeholder="例如：广东律见律师事务所" value="' + esc(p.firm) + '" oninput="state.profile.firm=this.value"></div>' +
      '<div class="form-item"><div class="label">个人履历介绍</div>' +
        '<textarea class="textarea" id="pfIntro" placeholder="介绍您的执业领域、经验和擅长方向…" oninput="state.profile.intro=this.value">' + esc(p.intro) + '</textarea></div>' +
      '<div class="form-item"><div class="label">可接案件类型</div>' +
        '<div class="opt-row">' + accOpts + '</div></div>' +
    '</div>' +
    '<div style="padding:0 16px 24px">' +
      '<button class="btn btn-accent" style="margin-bottom:10px" onclick="saveProfile()">保存</button>' +
      '<button class="btn btn-ghost" onclick="previewProfile()">预览主页</button>' +
    '</div>';
};

function pickPhoto() {
  const el = document.getElementById('photoInput');
  if (el) el.click();
}

function onPhotoChange(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    state.profile.photo = e.target.result;
    render();
  };
  reader.readAsDataURL(file);
}

function toggleAcceptType(t) {
  const p = getProfile();
  const i = p.accept.indexOf(t);
  if (i >= 0) { p.accept.splice(i, 1); } else { p.accept.push(t); }
  render();
}

function saveProfile() {
  const p = getProfile();
  if (!p.name.trim()) { toast('请填写姓名'); return; }
  if (!/^1\d{10}$/.test((p.phone || '').trim())) { toast('请填写正确的联系电话'); return; }
  try { localStorage.setItem('lvjian_profile', JSON.stringify(p)); } catch (e) {}
  toast('已保存');
}

function previewProfile() {
  const p = getProfile();
  if (!p.name.trim()) { toast('请填写姓名'); return; }
  if (!/^1\d{10}$/.test((p.phone || '').trim())) { toast('请先填写联系电话'); return; }
  saveProfile();
  go('client-home');
}

// ============ 启动 ============
window.go = go;
window.goClientHome = goClientHome;
window.goLawyer = goLawyer;
window.historyBack = historyBack;
window.startConsult = startConsult;
window.onCasePick = onCasePick;
window.pickOption = pickOption;
window.onText = onText;
window.nextToDescribe = nextToDescribe;
window.sendFollowup = sendFollowup;
window.skipFollowup = skipFollowup;
window.finishFollowup = finishFollowup;
window.submitLead = submitLead;
window.onContactName = onContactName;
window.onContactPhone = onContactPhone;
window.setLeadFilter = setLeadFilter;
window.setLeadDetailTab = setLeadDetailTab;
window.openLead = openLead;
window.advanceLead = advanceLead;
window.switchToClient = switchToClient;
window.goClientTab = goClientTab;
window.openClientRecord = openClientRecord;
window.setClientRecordTab = setClientRecordTab;
window.toast = toast;
window.pickPhoto = pickPhoto;
window.onPhotoChange = onPhotoChange;
window.toggleAcceptType = toggleAcceptType;
window.saveProfile = saveProfile;
window.previewProfile = previewProfile;
window.shareCard = shareCard;
window.previewClientHome = previewClientHome;

// 根据 URL hash 决定初始视图，支持直接打开律师工作台
// 支持：#lawyer / #lawyer-home / #lawyer-leads / #lawyer-mine / #lawyer-profile-edit
(function bootstrap() {
  const h = (window.location.hash || '').replace(/^#\/?/, '').trim();
  if (h === 'lawyer-profile-edit') {
    go('lawyer-profile-edit');
    return;
  }
  const m = h.match(/^lawyer(?:-(home|leads|analytics|mine))?$/);
  if (m) {
    goLawyer(m[1] || 'home');
  } else {
    go('client-home');
  }
})();

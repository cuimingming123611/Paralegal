// 数据层：案型模板、演示律师、演示线索，以及 localStorage 持久化的闭环数据

const CASES = {
  labor: {
    key: 'labor',
    name: '劳动争议',
    icon: 'labor',
    color: '#1d3a6e',
    bg: '#eef3fb',
    desc: '欠薪 · 未签合同 · 违法辞退',
    guide: '请从入职、工资或解除经过开始说明，并告诉我们你现在最希望解决什么。',
    questions: [
      { id: 'q1', type: 'text', label: '用人单位名称', required: true, placeholder: '例如：某某有限公司' },
      { id: 'q2', type: 'text', label: '工作地点', required: false, placeholder: '例如：深圳市南山区' },
      { id: 'q3', type: 'date', label: '入职时间', required: true },
      { id: 'q4', type: 'single', label: '是否签订书面劳动合同', required: true, options: ['已签订', '未签订', '不清楚'] },
      { id: 'q5', type: 'money', label: '月工资标准（税前）', required: false, placeholder: '例如：12000' },
      { id: 'q6', type: 'single', label: '目前是否已离职', required: true, options: ['仍在职', '已离职'] },
      { id: 'q7', type: 'multi', label: '你遇到的主要问题', required: true, options: ['拖欠工资', '未签合同', '违法辞退/解除', '加班费争议', '社保公积金', '其他'] },
    ],
    followups: [
      '请问拖欠工资是从哪个月开始、至今累计大约多少金额？',
      '公司解除劳动关系的具体理由是书面通知还是口头告知？',
      '你手上目前保留有哪些证据？例如劳动合同、工资流水、考勤记录、解除通知、聊天记录等。',
    ],
  },
  marriage: {
    key: 'marriage',
    name: '婚姻家事',
    icon: 'marriage',
    color: '#b3382c',
    bg: '#fbe7e4',
    desc: '离婚 · 子女抚养 · 财产债务',
    guide: '请简要说明目前的婚姻状况、主要分歧，以及你最关心的子女或财产问题。',
    questions: [
      { id: 'q1', type: 'date', label: '结婚登记时间', required: true },
      { id: 'q2', type: 'single', label: '是否已分居', required: false, options: ['未分居', '已分居'] },
      { id: 'q3', type: 'single', label: '双方是否都同意离婚', required: false, options: ['双方同意', '一方不同意', '尚不确定'] },
      { id: 'q4', type: 'single', label: '是否有未成年子女', required: true, options: ['有', '没有'] },
      { id: 'q5', type: 'text', label: '主要共同财产', required: false, placeholder: '例如：房产、车辆、存款等' },
      { id: 'q6', type: 'multi', label: '你最关心的问题', required: true, options: ['离婚', '子女抚养权', '财产分割', '共同债务', '其他'] },
    ],
    followups: [
      '子女目前由谁照顾？你的抚养权诉求是怎样的？',
      '是否担心对方转移财产，或近期有大额财产变动？',
      '有没有已经向法院起诉或申请过调解？',
    ],
  },
  traffic: {
    key: 'traffic',
    name: '交通事故',
    icon: 'traffic',
    color: '#b7791f',
    bg: '#fdf1dc',
    desc: '责任 · 伤情 · 保险 · 赔偿',
    guide: '请从事故经过、责任认定、受伤治疗和目前赔偿情况开始说明。',
    questions: [
      { id: 'q1', type: 'date', label: '事故发生时间', required: true },
      { id: 'q2', type: 'single', label: '你在事故中的身份', required: true, options: ['驾驶人', '乘客', '行人', '非机动车驾驶人'] },
      { id: 'q3', type: 'single', label: '是否已出具责任认定书', required: true, options: ['已出具', '尚未出具'] },
      { id: 'q4', type: 'single', label: '是否有人受伤', required: true, options: ['有人受伤', '无人受伤'] },
      { id: 'q5', type: 'single', label: '双方是否都有保险', required: false, options: ['都有', '对方无保险', '我方无保险', '不清楚'] },
      { id: 'q6', type: 'multi', label: '你最关心的问题', required: true, options: ['责任认定', '医疗费赔偿', '误工/伤残赔偿', '车辆损失', '其他'] },
    ],
    followups: [
      '伤者目前治疗到什么阶段，是否已出院、后续还需不需要继续治疗？',
      '对方或保险公司目前有没有垫付过费用、给出了什么赔偿方案？',
      '事故责任目前是如何划分的？你对责任比例有没有异议？',
    ],
  },
};

// 演示律师（客户侧展示）
const LAWYER = {
  name: '林律师',
  firm: '广东律见律师事务所',
  city: '深圳',
  years: '执业 12 年',
  field: '民商事争议解决 · 劳动与合同',
  verified: true,
  intro: '专注劳动与合同纠纷、婚姻家事、交通事故等民商事争议解决十余年，累计处理相关案件 800 余件。擅长从事实与证据入手，为当事人提供清晰、务实的方案。',
  services: [
    { key: 'labor', label: '劳动争议', color: '#1d3a6e', bg: '#eef3fb' },
    { key: 'marriage', label: '婚姻家事', color: '#b3382c', bg: '#fbe7e4' },
    { key: 'traffic', label: '交通事故', color: '#b7791f', bg: '#fdf1dc' },
    { key: 'contract', label: '合同纠纷', color: '#1d7a4f', bg: '#e2f4ea' },
  ],
  stats: { cases: 800, years: 12, consult: 1500 },
  cases_demo: [
    { title: '劳动者被违法辞退，追讨经济赔偿金', result: '仲裁获支持', tag: '劳动' },
    { title: '离婚财产分割与子女抚养权', result: '调解结案', tag: '婚姻' },
    { title: '交通事故人身损害赔偿', result: '获赔 32 万元', tag: '交通' },
  ],
};

// 演示线索（律师侧初始数据）
const SEED_LEADS = [
  {
    id: 'L2026120301',
    name: '王先生',
    phone: '138****2031',
    case: 'labor',
    status: 'submitted',
    time: '2026-12-03 09:12',
    channel: '公众号',
    unread: true,
    summary: {
      one_line: '入职 3 年未签劳动合同，被口头辞退后拖欠 2 个月工资。',
      timeline: ['2023-03 入职某科技公司', '一直未签订书面劳动合同', '2026-11 被口头通知解除', '2026-12 拖欠工资 2 个月'],
      dispute: '未签书面劳动合同的二倍工资差额，以及违法解除的经济赔偿。',
      demand: '要求公司支付拖欠工资、二倍工资差额及违法解除赔偿金。',
      evidence: ['工资银行流水', '考勤截图', '解除微信通知'],
      missing: '入职时是否填写过入职登记表需核实；公司解除的具体理由不明。',
      follow_questions: ['公司是否出具过书面解除通知？', '入职登记表是否由本人签署？'],
      conclusion: '本案核心在于二倍工资差额与违法解除赔偿两项主张，建议尽快固定“未签合同+被辞退”的证据链，并在仲裁时效内申请劳动仲裁。',
      advice: '1. 尽快调取工资银行流水与考勤记录，证明劳动关系存续；2. 要求公司出具书面解除通知或保留口头辞退的录音；3. 优先申请劳动仲裁，注意 1 年仲裁时效。',
    },
    formAnswers: [
      { label: '用人单位名称', value: '深圳市某某科技有限公司' },
      { label: '工作地点', value: '深圳市南山区' },
      { label: '入职时间', value: '2023-03-01' },
      { label: '是否签订书面劳动合同', value: '未签订' },
      { label: '月工资标准（税前）', value: '12000' },
      { label: '目前是否已离职', value: '已离职' },
      { label: '你遇到的主要问题', value: '拖欠工资、违法辞退/解除' },
    ],
    followupQA: [
      { question: '请问拖欠工资是从哪个月开始、至今累计大约多少金额？', answer: '从10月开始，欠了两个月大概两万四。' },
      { question: '公司解除劳动关系的具体理由是书面通知还是口头告知？', answer: '口头说的，没有书面通知。' },
      { question: '你手上目前保留有哪些证据？例如劳动合同、工资流水、考勤记录、解除通知、聊天记录等。', answer: '有工资流水和考勤截图，还有老板微信里说辞退我的记录。' },
    ],
    transcript: [
      { role: 'assistant', text: '您好，请问您遇到什么劳动问题？' },
      { role: 'user', text: '我在公司干了3年，一直没签合同，上个月被老板口头辞退了，还欠我两个月工资。' },
    ],
  },
  {
    id: 'L2026120302',
    name: '陈女士',
    phone: '159****7762',
    case: 'marriage',
    status: 'processed',
    time: '2026-12-02 20:45',
    channel: '朋友圈',
    unread: false,
    summary: {
      one_line: '结婚 8 年育有一子，感情破裂欲离婚，双方对抚养权和房产分割有分歧。',
      timeline: ['2018-05 结婚登记', '2020-02 生育一子', '2026-06 起分居', '已就离婚、抚养权、房产协商未果'],
      dispute: '未成年子女抚养权归属，及婚后共同购置房产的分割比例。',
      demand: '争取子女抚养权，并主张房产按比例分割。',
      evidence: ['结婚证', '房产证', '分居期间的沟通记录'],
      missing: '双方名下是否存在共同债务需进一步梳理。',
      follow_questions: ['孩子目前由谁实际照顾？', '是否存在夫妻共同债务？'],
      conclusion: '双方对离婚意愿基本一致，争议集中在抚养权与房产分割，具备调解空间，建议优先通过协议或诉讼调解解决，减少对抗。',
      advice: '1. 收集子女长期随己方生活的证据（就学、就医、日常照料记录）；2. 梳理房产出资来源与婚后还贷情况；3. 提前排查夫妻共同债务，避免离婚后追偿风险。',
    },
    formAnswers: [
      { label: '结婚登记时间', value: '2018-05-20' },
      { label: '是否已分居', value: '已分居' },
      { label: '双方是否都同意离婚', value: '一方不同意' },
      { label: '是否有未成年子女', value: '有' },
      { label: '主要共同财产', value: '婚后购置房产一套、存款若干' },
      { label: '你最关心的问题', value: '离婚、子女抚养权、财产分割' },
    ],
    followupQA: [
      { question: '子女目前由谁照顾？你的抚养权诉求是怎样的？', answer: '孩子一直跟着我，我要抚养权。' },
      { question: '是否担心对方转移财产，或近期有大额财产变动？', answer: '有点担心他偷偷转钱。' },
      { question: '有没有已经向法院起诉或申请过调解？', answer: '还没有，想先咨询。' },
    ],
    transcript: [
      { role: 'assistant', text: '请问您目前的婚姻状况和主要分歧是？' },
      { role: 'user', text: '结婚8年有个儿子，感情破裂想离婚，孩子和房子谈不拢。' },
    ],
  },
  {
    id: 'L2026120201',
    name: '刘先生',
    phone: '137****4489',
    case: 'traffic',
    status: 'processed',
    time: '2026-12-02 14:20',
    channel: '视频号',
    unread: false,
    summary: {
      one_line: '机动车事故致骨折，责任已认定对方全责，对赔偿金额有异议。',
      timeline: ['2026-11-15 事故发生', '2026-11-20 责任认定对方全责', '住院治疗 15 天', '保险方案与诉求差距较大'],
      dispute: '误工费、后续治疗费及精神抚慰金的赔偿标准。',
      demand: '在保险方案基础上提高赔偿，争取合理误工与后续治疗费用。',
      evidence: ['责任认定书', '住院病历', '医疗费票据'],
      missing: '是否有伤残鉴定结论尚待确认。',
      follow_questions: ['是否已申请伤残鉴定？', '误工损失如何证明？'],
      conclusion: '责任认定对方全责对己方有利，争议集中在赔偿金额，建议尽快启动伤残鉴定以固定损失，再与保险公司协商或诉讼主张。',
      advice: '1. 尽快申请伤残鉴定，明确伤残等级与赔偿基数；2. 整理医疗费、误工证明（工资流水、单位证明）等票据；3. 若协商差距大，可在法定时效内提起诉讼。',
    },
    formAnswers: [
      { label: '事故发生时间', value: '2026-11-15' },
      { label: '你在事故中的身份', value: '行人' },
      { label: '是否已出具责任认定书', value: '已出具' },
      { label: '是否有人受伤', value: '有人受伤' },
      { label: '双方是否都有保险', value: '都有' },
      { label: '你最关心的问题', value: '医疗费赔偿、误工/伤残赔偿' },
    ],
    followupQA: [
      { question: '伤者目前治疗到什么阶段，是否已出院、后续还需不需要继续治疗？', answer: '已经出院了，医生说还要复查。' },
      { question: '对方或保险公司目前有没有垫付过费用、给出了什么赔偿方案？', answer: '保险公司给了一个方案，我觉得太低。' },
      { question: '事故责任目前是如何划分的？你对责任比例有没有异议？', answer: '对方全责，我认可这个认定。' },
    ],
    transcript: [
      { role: 'assistant', text: '请说明事故经过和目前的赔偿情况。' },
      { role: 'user', text: '上个月被车撞骨折，对方全责，保险公司赔得太少。' },
    ],
  },
];

// 经营分析数据
const ANALYTICS = {
  funnel: [
    { label: '主页访问', value: 328 },
    { label: '案型选择', value: 156 },
    { label: '开始填写', value: 89 },
    { label: '成功提交', value: 34 },
    { label: '已联系', value: 28 },
    { label: '有效咨询', value: 21 },
    { label: '已面谈', value: 11 },
    { label: '已委托', value: 6 },
  ],
  channels: [
    { name: '公众号', visits: 128, submits: 16, effective: 10 },
    { name: '朋友圈', visits: 76, submits: 9, effective: 6 },
    { name: '视频号', visits: 64, submits: 5, effective: 3 },
    { name: '小红书', visits: 41, submits: 3, effective: 2 },
    { name: '线下活动', visits: 19, submits: 1, effective: 0 },
  ],
};

// 可接案型的展示元信息（名称 -> 图标 + 配色）
const CASE_TYPE_META = {
  '劳动争议': { icon: 'labor', color: '#1d3a6e', bg: '#eef3fb' },
  '婚姻家事': { icon: 'marriage', color: '#b3382c', bg: '#fbe7e4' },
  '交通事故': { icon: 'traffic', color: '#b7791f', bg: '#fdf1dc' },
  '合同纠纷': { icon: 'contract', color: '#1d7a4f', bg: '#e2f4ea' },
  '民间借贷': { icon: 'money', color: '#6b4fa0', bg: '#f0eafb' },
  '公司法务': { icon: 'company', color: '#2a6f97', bg: '#e3f1f8' },
};

// localStorage 持久化：客户提交的线索追加进律师侧列表
const STORE_KEY = 'lvjian_demo_leads';

function loadLeads() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(SEED_LEADS));
}

function saveLeads(leads) {
  localStorage.setItem(STORE_KEY, JSON.stringify(leads));
}

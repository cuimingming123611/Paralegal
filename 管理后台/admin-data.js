// ============================================================
// 律见 · 管理后台 数据层
// 数据模型与小程序 demo（data.js）完全对齐，含 localStorage 持久化
// ============================================================

// ---- 字段类型（对应小程序表单与对话采集）----
// text   文本输入
// date   日期选择
// money  金额数字
// single 单选（options）
// multi  多选（options）
// area   多行文本
const FIELD_TYPES = [
  { key: 'text',   name: '单行文本',   desc: '短文本输入框' },
  { key: 'area',   name: '多行文本',   desc: '大段文字描述' },
  { key: 'date',   name: '日期',       desc: '日期选择器' },
  { key: 'money',  name: '金额',       desc: '数字金额输入' },
  { key: 'single', name: '单选',       desc: '从选项中选择一个' },
  { key: 'multi',  name: '多选',       desc: '从选项中选择多个' },
];

// ---- 字段来源（前端表单 vs 对话追问）----
// form    前端表单：小程序表单页收集
// dialog  对话追问：AI 对话中追问获取
const FIELD_SOURCE = {
  form:   { key: 'form',   name: '表单填写', desc: '在表单页由用户直接填写' },
  dialog: { key: 'dialog', name: '对话追问', desc: '由 AI 在对话中追问获取' },
};

// ---- 模型厂商预设 ----
const MODEL_VENDORS = ['OpenAI', 'DeepSeek', '智谱 GLM', '通义千问', '文心一言', 'Moonshot', '自定义'];

// ---- 案件类型（内置演示案型，字段结构对齐小程序 CASES）----
const SEED_CASE_TYPES = [
  {
    id: 'labor',
    name: '劳动争议',
    icon: 'labor',
    color: '#1d3a6e',
    desc: '欠薪 · 未签合同 · 违法辞退',
    guide: '请从入职、工资或解除经过开始说明，并告诉我们你现在最希望解决什么。',
    enabled: true,
    fields: [
      { id: 'f1', label: '用人单位名称', type: 'text', source: 'form', required: true,  placeholder: '例如：某某有限公司', options: [] },
      { id: 'f2', label: '工作地点',     type: 'text', source: 'form', required: false, placeholder: '例如：深圳市南山区', options: [] },
      { id: 'f3', label: '入职时间',     type: 'date', source: 'form', required: true,  placeholder: '', options: [] },
      { id: 'f4', label: '是否签订书面劳动合同', type: 'single', source: 'form', required: true, placeholder: '', options: ['已签订', '未签订', '不清楚'] },
      { id: 'f5', label: '月工资标准（税前）', type: 'money', source: 'form', required: false, placeholder: '例如：12000', options: [] },
      { id: 'f6', label: '目前是否已离职', type: 'single', source: 'form', required: true, placeholder: '', options: ['仍在职', '已离职'] },
      { id: 'f7', label: '你遇到的主要问题', type: 'multi', source: 'form', required: true, placeholder: '', options: ['拖欠工资', '未签合同', '违法辞退/解除', '加班费争议', '社保公积金', '其他'] },
      { id: 'f8', label: '拖欠工资详情', type: 'area', source: 'dialog', required: false, placeholder: '从哪个月开始拖欠、累计金额等', options: [] },
      { id: 'f9', label: '解除理由',     type: 'text', source: 'dialog', required: false, placeholder: '书面通知还是口头告知', options: [] },
      { id: 'f10', label: '现有证据',    type: 'multi', source: 'dialog', required: false, placeholder: '', options: ['劳动合同', '工资流水', '考勤记录', '解除通知', '聊天记录'] },
    ],
    followups: [
      '请问拖欠工资是从哪个月开始、至今累计大约多少金额？',
      '公司解除劳动关系的具体理由是书面通知还是口头告知？',
      '你手上目前保留有哪些证据？例如劳动合同、工资流水、考勤记录、解除通知、聊天记录等。',
    ],
  },
  {
    id: 'marriage',
    name: '婚姻家事',
    icon: 'marriage',
    color: '#b3382c',
    desc: '离婚 · 子女抚养 · 财产债务',
    guide: '请简要说明目前的婚姻状况、主要分歧，以及你最关心的子女或财产问题。',
    enabled: true,
    fields: [
      { id: 'f1', label: '结婚登记时间', type: 'date', source: 'form', required: true, placeholder: '', options: [] },
      { id: 'f2', label: '是否已分居', type: 'single', source: 'form', required: false, placeholder: '', options: ['未分居', '已分居'] },
      { id: 'f3', label: '双方是否都同意离婚', type: 'single', source: 'form', required: false, placeholder: '', options: ['双方同意', '一方不同意', '尚不确定'] },
      { id: 'f4', label: '是否有未成年子女', type: 'single', source: 'form', required: true, placeholder: '', options: ['有', '没有'] },
      { id: 'f5', label: '主要共同财产', type: 'text', source: 'form', required: false, placeholder: '例如：房产、车辆、存款等', options: [] },
      { id: 'f6', label: '你最关心的问题', type: 'multi', source: 'form', required: true, placeholder: '', options: ['离婚', '子女抚养权', '财产分割', '共同债务', '其他'] },
      { id: 'f7', label: '子女照顾情况', type: 'text', source: 'dialog', required: false, placeholder: '目前由谁照顾', options: [] },
      { id: 'f8', label: '是否存在共同债务', type: 'single', source: 'dialog', required: false, placeholder: '', options: ['有', '没有', '不清楚'] },
    ],
    followups: [
      '子女目前由谁照顾？你的抚养权诉求是怎样的？',
      '是否担心对方转移财产，或近期有大额财产变动？',
      '有没有已经向法院起诉或申请过调解？',
    ],
  },
  {
    id: 'traffic',
    name: '交通事故',
    icon: 'traffic',
    color: '#b7791f',
    desc: '责任 · 伤情 · 保险 · 赔偿',
    guide: '请从事故经过、责任认定、受伤治疗和目前赔偿情况开始说明。',
    enabled: true,
    fields: [
      { id: 'f1', label: '事故发生时间', type: 'date', source: 'form', required: true, placeholder: '', options: [] },
      { id: 'f2', label: '你在事故中的身份', type: 'single', source: 'form', required: true, placeholder: '', options: ['驾驶人', '乘客', '行人', '非机动车驾驶人'] },
      { id: 'f3', label: '是否已出具责任认定书', type: 'single', source: 'form', required: true, placeholder: '', options: ['已出具', '尚未出具'] },
      { id: 'f4', label: '是否有人受伤', type: 'single', source: 'form', required: true, placeholder: '', options: ['有人受伤', '无人受伤'] },
      { id: 'f5', label: '双方是否都有保险', type: 'single', source: 'form', required: false, placeholder: '', options: ['都有', '对方无保险', '我方无保险', '不清楚'] },
      { id: 'f6', label: '你最关心的问题', type: 'multi', source: 'form', required: true, placeholder: '', options: ['责任认定', '医疗费赔偿', '误工/伤残赔偿', '车辆损失', '其他'] },
      { id: 'f7', label: '伤情治疗情况', type: 'area', source: 'dialog', required: false, placeholder: '是否出院、后续治疗等', options: [] },
      { id: 'f8', label: '是否已申请伤残鉴定', type: 'single', source: 'dialog', required: false, placeholder: '', options: ['已申请', '未申请', '不清楚'] },
    ],
    followups: [
      '伤者目前治疗到什么阶段，是否已出院、后续还需不需要继续治疗？',
      '对方或保险公司目前有没有垫付过费用、给出了什么赔偿方案？',
      '事故责任目前是如何划分的？你对责任比例有没有异议？',
    ],
  },
];

// ---- 律师（注册信息，字段对齐小程序律师主页/编辑）----
const SEED_LAWYERS = [
  {
    id: 'LW001',
    name: '林律师',
    phone: '13800002031',
    firm: '广东律见律师事务所',
    city: '深圳',
    years: '执业 12 年',
    field: '民商事争议解决 · 劳动与合同',
    intro: '专注劳动与合同纠纷、婚姻家事、交通事故等民商事争议解决十余年，累计处理相关案件 800 余件。',
    accept: ['劳动争议', '婚姻家事', '交通事故', '合同纠纷'],
    verified: true,
    status: 'approved', // approved / pending / disabled
    regTime: '2026-11-02 10:20',
    cases: 800,
    consult: 1500,
  },
  {
    id: 'LW002',
    name: '王律师',
    phone: '15900007762',
    firm: '北京中正律师事务所',
    city: '北京',
    years: '执业 6 年',
    field: '合同纠纷 · 公司法务',
    intro: '擅长合同审查、股权争议与公司常年法律顾问，服务企业客户 200 余家。',
    accept: ['合同纠纷', '公司法务'],
    verified: false,
    status: 'pending',
    regTime: '2026-12-02 14:35',
    cases: 260,
    consult: 520,
  },
  {
    id: 'LW003',
    name: '陈律师',
    phone: '13700004489',
    firm: '上海衡平律师事务所',
    city: '上海',
    years: '执业 9 年',
    field: '婚姻家事 · 继承',
    intro: '专注婚姻家事与财富传承，擅长高净值家庭离婚财产分割与子女抚养争议。',
    accept: ['婚姻家事'],
    verified: true,
    status: 'disabled',
    regTime: '2026-10-18 09:05',
    cases: 410,
    consult: 900,
  },
];

// ---- 模型管理（可用大模型 + API Key）----
const SEED_MODELS = [
  {
    id: 'M001',
    vendor: 'DeepSeek',
    modelName: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'sk-******9f2a',       // 脱敏存储示意
    enabled: true,
    temperature: 0.7,
    maxTokens: 2048,
    usage: '追问 / 摘要 / 分析 / 建议',
  },
  {
    id: 'M002',
    vendor: '智谱 GLM',
    modelName: 'glm-4-plus',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    apiKey: '******',
    enabled: false,
    temperature: 0.6,
    maxTokens: 2048,
    usage: '备用 · 分析',
  },
  {
    id: 'M003',
    vendor: 'OpenAI',
    modelName: 'gpt-4o-mini',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '******',
    enabled: false,
    temperature: 0.5,
    maxTokens: 4096,
    usage: '备用',
  },
];

// ---- 智能体提示词（按案件类型配置四类 Prompt）----
// 四类：追问 followup / 案情摘要 summary / AI 分析 analysis / AI 建议 advice
const SEED_AGENTS = [
  {
    id: 'labor',
    caseName: '劳动争议',
    modelId: 'M001',
    prompts: {
      followup: '你是资深劳动争议律师助手。请围绕欠薪、未签合同、违法辞退、加班费、社保等争议点，一次只追问一个问题，语气温和专业，引导用户补充关键事实与证据；用户回答“不知道”或跳过时不要纠缠。',
      summary: '请根据用户提供的劳动争议信息，用一句话概括案情，并整理关键时间线、主要争议、客户诉求、已有证据与待核实信息，输出结构化案件摘要，不提供法律结论。',
      analysis: '请作为劳动争议律师，分析本案的法律关系与争议焦点，评估证据链是否完整，指出有利与不利因素，并给出初步法律判断（注明仅供参考，不构成法律意见）。',
      advice: '请针对本案给出清晰、可执行的行动建议，按步骤列出（如固定证据、申请仲裁、注意时效等），并提示相关法律风险。',
    },
  },
  {
    id: 'marriage',
    caseName: '婚姻家事',
    modelId: 'M001',
    prompts: {
      followup: '你是婚姻家事律师助手。请围绕婚姻状况、子女抚养、财产债务、分居情况等，一次只追问一个问题，语气温和，引导用户补充关键事实；用户回答“不知道”或跳过时不要纠缠。',
      summary: '请根据用户提供的婚姻家事信息，用一句话概括案情，整理关键时间线、主要争议、客户诉求、已有证据与待核实信息，输出结构化摘要，不提供法律结论。',
      analysis: '请作为婚姻家事律师，分析离婚条件、子女抚养权归属、财产分割与债务承担等焦点，评估证据完整度，给出初步法律判断（仅供参考，不构成法律意见）。',
      advice: '请给出清晰可执行的行动建议，如收集子女抚养证据、梳理财产、排查共同债务、优先调解等，按步骤列出并提示风险。',
    },
  },
  {
    id: 'traffic',
    caseName: '交通事故',
    modelId: 'M001',
    prompts: {
      followup: '你是交通事故律师助手。请围绕事故经过、责任认定、伤情治疗、保险与赔偿等，一次只追问一个问题，引导用户补充关键事实；用户回答“不知道”或跳过时不要纠缠。',
      summary: '请根据用户提供的交通事故信息，用一句话概括案情，整理关键时间线、主要争议、客户诉求、已有证据与待核实信息，输出结构化摘要，不提供法律结论。',
      analysis: '请作为交通事故律师，分析责任划分、赔偿项目与标准（医疗费、误工、伤残、精神损害等），评估证据完整度，给出初步法律判断（仅供参考）。',
      advice: '请给出清晰可执行的行动建议，如申请伤残鉴定、整理票据与误工证明、与保险协商或诉讼等，按步骤列出并提示时效风险。',
    },
  },
];

// ---- 线索（记录用户回复 + AI 总结分析，对齐小程序 SEED_LEADS）----
const SEED_LEADS = [
  {
    id: 'L2026120301',
    name: '王先生',
    phone: '138****2031',
    case: 'labor',
    status: 'submitted',   // submitted / processed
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
      advice: '1. 收集子女长期随己方生活的证据；2. 梳理房产出资来源与婚后还贷情况；3. 提前排查夫妻共同债务。',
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
      advice: '1. 尽快申请伤残鉴定；2. 整理医疗费、误工证明等票据；3. 协商差距大时在法定时效内提起诉讼。',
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

// ---- 系统账号 ----
const SEED_ACCOUNTS = [
  { id: 'A001', username: 'admin', nickname: '超级管理员', role: 'superadmin', phone: '13800000000', email: 'admin@lvjian.cn', status: 'active', lastLogin: '2026-12-04 16:10', createdAt: '2026-10-01 09:00' },
  { id: 'A002', username: 'operator01', nickname: '运营专员小李', role: 'operator', phone: '13900000001', email: 'op01@lvjian.cn', status: 'active', lastLogin: '2026-12-04 11:22', createdAt: '2026-11-05 10:00' },
  { id: 'A003', username: 'finance01', nickname: '财务专员', role: 'finance', phone: '13700000002', email: 'fin@lvjian.cn', status: 'disabled', lastLogin: '2026-11-28 15:40', createdAt: '2026-11-05 10:30' },
];

// ---- 角色定义 ----
const ROLES = [
  { key: 'superadmin', name: '超级管理员', desc: '拥有全部权限，可管理账号与系统配置' },
  { key: 'operator',   name: '运营人员',   desc: '管理律师、线索与案件类型，可查看 AI 分析' },
  { key: 'finance',    name: '财务人员',   desc: '查看线索与账单，无配置权限' },
];

// ---- 线索状态 ----
const LEAD_STATUS = {
  submitted: { name: '待处理', cls: 'red' },
  processed: { name: '已处理', cls: 'green' },
};

// ---- localStorage 键名（与小程序隔离，独立命名空间）----
const STORE = {
  lawyers:   'lvjian_admin_lawyers',
  caseTypes: 'lvjian_admin_case_types',
  leads:     'lvjian_admin_leads',
  models:    'lvjian_admin_models',
  agents:    'lvjian_admin_agents',
  accounts:  'lvjian_admin_accounts',
};

function loadStore(key, seed) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed != null) return parsed;
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(seed));
}
function saveStore(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
}

// ---- 数据访问层 ----
const DB = {
  getLawyers()   { return loadStore(STORE.lawyers, SEED_LAWYERS); },
  setLawyers(v)  { saveStore(STORE.lawyers, v); },

  getCaseTypes() { return loadStore(STORE.caseTypes, SEED_CASE_TYPES); },
  setCaseTypes(v){ saveStore(STORE.caseTypes, v); },

  getLeads()     { return loadStore(STORE.leads, SEED_LEADS); },
  setLeads(v)    { saveStore(STORE.leads, v); },

  getModels()    { return loadStore(STORE.models, SEED_MODELS); },
  setModels(v)   { saveStore(STORE.models, v); },

  getAgents()    { return loadStore(STORE.agents, SEED_AGENTS); },
  setAgents(v)   { saveStore(STORE.agents, v); },

  getAccounts()  { return loadStore(STORE.accounts, SEED_ACCOUNTS); },
  setAccounts(v) { saveStore(STORE.accounts, v); },
};

// ---- 工具 ----
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function uid(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function nowStr() {
  const d = new Date();
  const p = (n) => (n < 10 ? '0' + n : '' + n);
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function maskPhone(p) {
  if (!p) return '';
  return String(p).replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2');
}
function typeName(key) {
  const t = FIELD_TYPES.find((x) => x.key === key);
  return t ? t.name : key;
}
function sourceName(key) {
  return FIELD_SOURCE[key] ? FIELD_SOURCE[key].name : key;
}

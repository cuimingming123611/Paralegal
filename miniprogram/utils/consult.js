const { viewLawyerId } = require('./session');

function startCase(ct) {
  const app = getApp();
  app.globalData.intake = {
    lawyerId: viewLawyerId(),
    caseTypeId: ct.id,
    caseName: ct.name,
    guide: ct.guide || '',
    fields: (ct.fields || []).filter((f) => !f.source || f.source === 'form'),
    answers: {},
    formAnswers: [],
    description: '',
    followupQA: [],
  };
  wx.navigateTo({ url: '/pages/client/form/index' });
}

module.exports = { startCase };

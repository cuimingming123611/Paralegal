const { startCase } = require('../../../utils/consult');

const { withShare } = require('../../../utils/share');
Page(withShare({
  data: { types: [] },
  onShow() {
    const lawyer = getApp().globalData.lawyer;
    this.setData({ types: (lawyer && lawyer.caseTypes) || [] });
  },
  pick(e) {
    const ct = this.data.types.find((c) => c.id === e.currentTarget.dataset.id);
    if (ct) startCase(ct);
  },
}));

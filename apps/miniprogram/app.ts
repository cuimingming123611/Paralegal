import { login } from './services/auth';
import { initCloud } from './services/cloud';

App<IAppOption>({
  globalData: {
    cloudReady: false,
    session: null,
  },
  onLaunch() {
    this.globalData.cloudReady = initCloud();
    if (!this.globalData.cloudReady) {
      return;
    }

    void login()
      .then((session) => {
        this.globalData.session = session;
      })
      .catch((error: unknown) => {
        this.globalData.session = null;
        console.error('[auth] 登录失败', error);
      });
  },
});

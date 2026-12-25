/**
 * 小程序请求已备案域名。微信公众平台的 request、downloadFile 合法域名都要包含这个主机名。
 * 云托管默认域名不能作为正式版合法域名。
 */
const USE_TEST_API = false;
const TEST_API_BASE = 'https://lvshutong-360367-9-1549276763.sh.run.tcloudbase.com';
const PROD_API_BASE = 'https://test.yshtcq.cn';

const API_BASE = USE_TEST_API ? TEST_API_BASE : PROD_API_BASE;

module.exports = { API_BASE, BRAND: '律述通' };

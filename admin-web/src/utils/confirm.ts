import { ElMessageBox } from 'element-plus';

/** 用户点取消时返回 false，而不是抛异常 */
export async function confirmAction(message: string, title = '请确认', danger = true): Promise<boolean> {
  try {
    await ElMessageBox.confirm(message, title, {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      confirmButtonClass: danger ? 'el-button--danger' : undefined,
    });
    return true;
  } catch {
    return false;
  }
}

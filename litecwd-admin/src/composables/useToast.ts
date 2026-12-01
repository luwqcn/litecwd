import { onScopeDispose, ref } from 'vue';

export type ToastType = 'success' | 'error';

/**
 * 统一的浮层提示：同一次作用域内只保留一个定时器，
 * 新的提示会取消上一次的关闭计时，组件卸载时自动清理。
 */
export function useToast(duration = 2000) {
  const message = ref('');
  const type = ref<ToastType>('success');
  const visible = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function showToast(msg: string, toastType: ToastType = 'success') {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    message.value = msg;
    type.value = toastType;
    visible.value = true;
    timer = setTimeout(() => {
      visible.value = false;
      timer = undefined;
    }, duration);
  }

  onScopeDispose(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  });

  return {
    toastMessage: message,
    toastType: type,
    toastVisible: visible,
    showToast,
  };
}

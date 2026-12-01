import { onBeforeUnmount, ref } from 'vue';

export type ChartRange = '7' | '30';

/** 折线图时间范围的本地持久化，两个图表 View 共用 */
export function useChartRange(storageKey: string) {
  const range = ref<ChartRange>('30');

  function load() {
    if (typeof window === 'undefined') return;
    try {
      const value = window.localStorage.getItem(storageKey);
      if (value === '7' || value === '30') {
        range.value = value;
      }
    } catch {
      // 隐私模式下 localStorage 可能不可用
    }
  }

  function save(value: ChartRange) {
    range.value = value;
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(storageKey, value);
    } catch {
      // 同上
    }
  }

  return { range, load, save };
}

/** ECharts 实例的 resize 监听与卸载清理 */
export function useChartResize(getInstance: () => { resize: () => void } | null) {
  function handleResize() {
    getInstance()?.resize();
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleResize);
  }
  onBeforeUnmount(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize);
    }
  });
  return { handleResize };
}

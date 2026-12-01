import { ref, watch } from 'vue';

const currentSiteId = ref(localStorage.getItem('litecwd_admin_site_id') || 'default');

watch(currentSiteId, (val) => {
  if (val) {
    localStorage.setItem('litecwd_admin_site_id', val);
  } else {
    localStorage.removeItem('litecwd_admin_site_id');
  }
});

export function useSite() {
  return {
    currentSiteId,
  };
}

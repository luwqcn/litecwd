<template>
  <div id="comments" ref="commentsRoot"></div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { useData } from "vitepress";

const commentsRoot = ref(null);
const commentsInstance = ref(null);
const { isDark, page } = useData();

const getTheme = () => (isDark.value ? "dark" : "light");

onMounted(async () => {
  if (!commentsRoot.value || typeof window === "undefined") return;

  const apiBaseUrl = "https://litecwd-api.zishu.me";

  if (!apiBaseUrl) return;

  if (!window.LiteCWDComments) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/litecwd.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = (e) => reject(e);
      document.head.appendChild(script);
    }).catch(() => {});
  }

  if (!window.LiteCWDComments) return;

  const comments = new window.LiteCWDComments({
    el: commentsRoot.value,
    apiBaseUrl,
    siteId: 'litecwd-doc',
    theme: getTheme(),
  });

  commentsInstance.value = comments;

  comments.mount();

  watch(
    isDark,
    (value) => {
      if (!commentsInstance.value) return;
      commentsInstance.value.updateConfig({
        theme: value ? "dark" : "light",
      });
    },
    { immediate: false }
  );

  watch(
    () => page.value.relativePath,
    () => {
      if (!commentsInstance.value) return;
      commentsInstance.value.updateConfig({});
    },
    { immediate: false }
  );
});

onBeforeUnmount(() => {
  if (commentsInstance.value) {
    commentsInstance.value.unmount();
    commentsInstance.value = null;
  }
});
</script>

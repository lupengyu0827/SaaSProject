<template>
  <text class="app-icon" :class="`icon-${name}`" :style="{ fontSize: size, color }" />
</template>
<script setup lang="ts">
withDefaults(defineProps<{ name: string; size?: string; color?: string }>(), {
  size: '40rpx',
  color: 'inherit',
});
</script>

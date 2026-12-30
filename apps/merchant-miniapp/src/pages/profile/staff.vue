<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { StaffMember } from '@saas/contracts';
import { staff, disable } from '../../api/modules/merchant.api';
import { useAppTheme } from '../../composables/use-app-theme';
const { themeClass } = useAppTheme();
const list = ref<StaffMember[]>([]),
  name = ref(''),
  email = ref(''),
  password = ref(''),
  busy = ref(false),
  error = ref('');
async function run(action: 'load' | 'add' | 'disable', item?: StaffMember) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    if (item) {
      if (
        !(
          await uni.showModal({
            title: '确认停用员工？',
            content: item.displayName + ' 将无法再次登录',
          })
        ).confirm
      )
        return;
      list.value = await disable(item.id);
    } else if (action === 'add') {
      list.value = await staff({
        displayName: name.value.trim(),
        email: email.value.trim(),
        password: password.value,
      });
      name.value = email.value = password.value = '';
    } else list.value = await staff();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '操作失败';
  } finally {
    busy.value = false;
  }
}
onMounted(() => {
  void run('load');
});
</script>
<template>
  <view class="desk" :class="themeClass"
    ><view class="panel"
      >新增门店员工<view class="sub">仅店主可管理。员工可管理商品、开单、查看订单及发货。</view
      ><input v-model="name" class="field" placeholder="姓名" /><input
        v-model="email"
        class="field"
        placeholder="登录邮箱"
      /><input
        v-model="password"
        class="field"
        password
        placeholder="初始密码，至少 10 位"
      /><button
        class="primary"
        :disabled="busy || !name.trim() || !email.trim() || password.length < 10"
        @click="run('add')"
      >
        新增员工
      </button></view
    ><view v-if="error">{{ error }}</view>
    <view v-for="item in list" :key="item.id" class="panel"
      >{{ item.displayName }} · {{ item.email
      }}<button v-if="item.status === 'active'" :disabled="busy" @click="run('disable', item)">
        停用</button
      ><view v-else class="sub">已停用</view></view
    ></view
  >
</template>
<style scoped lang="scss">
@import '../../styles/merchant.scss';
</style>

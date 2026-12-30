<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import type { CampaignReport, StaffMember, ProductResponse } from '@saas/contracts';
import { campaign, staff } from '../../api/modules/merchant.api';
import { listProducts, listCategories } from '../../api/modules/product.api';
import { useAppTheme } from '../../composables/use-app-theme';
const { themeClass } = useAppTheme();
const report = ref<CampaignReport>(),
  s = computed(() => report.value?.storefront);
const people = ref<StaffMember[]>([]),
  products = ref<ProductResponse[]>([]),
  names = ref<Record<string, string>>({});
const hot = ref(''),
  busy = ref(false),
  error = ref(''),
  tab = ref(0),
  editing = ref(-1);
const tabs = ['装修', '商品分组', '发券', '销售', '足迹'];
function toggle(ids: string[], id: string) {
  const i = ids.indexOf(id);
  if (i < 0) ids.push(id);
  else ids.splice(i, 1);
}
function up(i: number) {
  const rows = s.value?.categories;
  if (rows && i > 0) rows.splice(i - 1, 0, ...rows.splice(i, 1));
}
function addOffer() {
  s.value?.offers.push({ id: Date.now().toString(36), kind: 'fixed', minimum: '0', value: '' });
}
async function run(save = false) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const r = report.value;
    if (save && r) {
      r.storefront.hotWords = hot.value.split(/[，,、\s]+/).filter(Boolean);
      report.value = await campaign({
        revision: r.revision,
        storefront: r.storefront,
        sellers: r.sellers,
      });
      void uni.showToast({ title: '已发布' });
    } else {
      const [data, users, cats] = await Promise.all([campaign(), staff(), listCategories()]);
      people.value = users.filter((u) => u.status === 'active');
      data.sellers = data.sellers.filter((id) => people.value.some((p) => p.id === id));
      const active = cats.filter((c) => c.status === 'active');
      names.value = Object.fromEntries(active.map((c) => [c.id, c.name]));
      const rows = data.storefront.categories.filter((c) => names.value[c.id]);
      for (const c of active)
        if (!rows.some((x) => x.id === c.id)) rows.push({ id: c.id, icon: '' });
      data.storefront.categories = rows;
      const items: ProductResponse[] = [];
      for (let page = 1; ; page++) {
        const result = await listProducts({ page, pageSize: 50, status: 'active' });
        items.push(...result.list);
        if (!result.list.length || items.length >= result.total) break;
      }
      products.value = items;
      const ids = new Set(items.map((i) => i.id));
      for (const g of data.storefront.groups)
        g.productIds = g.productIds.filter((id) => ids.has(id));
      hot.value = data.storefront.hotWords.join('，');
      report.value = data;
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : '操作失败';
    void uni.showToast({ title: error.value, icon: 'none' });
  } finally {
    busy.value = false;
  }
}
onMounted(() => run());
</script>
<template>
  <view class="desk" :class="themeClass">
    <view v-if="error" @click="run()">{{ error }} · 点击重新载入并放弃修改</view>
    <view v-if="busy">处理中…</view>
    <template v-if="report && s && !busy">
      <text
        v-for="(title, i) in tabs"
        :key="title"
        class="choice"
        :class="{ chosen: i === tab }"
        @click="tab = i"
        >{{ title }}</text
      >
      <template v-if="tab === 0">
        <view class="panel"
          ><view class="heading">首页与搜索</view>
          <input
            v-model="s.banner"
            class="field"
            maxlength="1024"
            placeholder="首页横幅 HTTPS 图片链接" />
          <input v-model="s.announcement" class="field" placeholder="公告" />
          <input v-model="hot" class="field" placeholder="热搜词，以逗号分隔" />
          <input v-model="s.shareTitle" class="field" placeholder="分享标题" />
          <input
            v-model="s.shareImage"
            class="field"
            maxlength="1024"
            placeholder="分享图 HTTPS 链接" />
          <view>商品描述 <up-switch v-model="s.showDescription" /></view>
          <view>详情图和视频 <up-switch v-model="s.showMedia" /></view
        ></view>
        <view class="panel"
          ><view class="heading">分类顺序与图标</view>
          <view v-for="(c, i) in s.categories" :key="c.id"
            >{{ names[c.id] }} <text v-if="i" class="choice" @click="up(i)">上移</text>
            <input
              v-model="c.icon"
              class="field"
              maxlength="1024"
              placeholder="图标 HTTPS 图片链接" /></view
        ></view>
      </template>
      <template v-if="tab === 1">
        <view class="sub"
          >每组最多 50 件在售商品，勾选推荐后在首页优先展示。发布时移除已下架商品。</view
        >
        <view v-for="(g, i) in s.groups" :key="i" class="panel">
          <input v-model="g.name" class="field" placeholder="分组名称" />
          首页推荐 <up-switch v-model="g.recommended" />
          <text class="choice" @click="editing = editing === i ? -1 : i"
            >选商品 · {{ g.productIds.length }}</text
          >
          <text class="choice" @click="s.groups.splice(i, 1)">删除</text>
          <template v-if="editing === i"
            ><view
              v-for="p in products"
              :key="p.id"
              class="field"
              :class="{ chosen: g.productIds.includes(p.id) }"
              @click="toggle(g.productIds, p.id)"
              >{{ p.name }} · {{ p.code }}</view
            ></template
          >
        </view>
        <button @click="s.groups.push({ name: '', recommended: false, productIds: [] })">
          新增分组
        </button>
      </template>
      <template v-if="tab === 2">
        <view class="sub"
          >每人每券限领一次。修改或下架不影响已领券。折扣填写减免百分比，例如 10 表示九折。</view
        >
        <view v-for="(o, i) in s.offers" :key="o.id" class="panel">
          <text class="choice" :class="{ chosen: o.kind === 'fixed' }" @click="o.kind = 'fixed'"
            >满减</text
          >
          <text class="choice" :class="{ chosen: o.kind === 'percent' }" @click="o.kind = 'percent'"
            >折扣</text
          >
          <text class="choice" @click="s.offers.splice(i, 1)">下架</text>
          使用门槛（元）<input v-model="o.minimum" class="field" type="digit" />
          {{ o.kind === 'fixed' ? '减免金额（元）' : '减免百分比（1–99）'
          }}<input v-model="o.value" class="field" type="digit" /> </view
        ><button @click="addOffer">新增优惠券</button>
      </template>
      <template v-if="tab === 3">
        <view class="panel"
          >选择销售人员，绑定后本人开单自动归属
          <view
            v-for="u in people"
            :key="u.id"
            class="field"
            :class="{ chosen: report.sellers.includes(u.id) }"
            @click="toggle(report.sellers, u.id)"
            >{{ u.displayName }} · {{ u.email }}</view
          ></view
        >
        <view class="panel"
          >累计成交
          <view v-if="!report.sales.length">暂无销售记录</view>
          <view v-for="row in report.sales" :key="row.id"
            >{{ row.name }} · {{ row.count }} 单 · ¥{{ row.amount }}</view
          ></view
        >
      </template>
      <view v-if="tab === 4" class="panel"
        >登录访客 · 同人同商品每分钟计一次，展示浏览量前 100
        <view v-if="!report.visits.length">暂无足迹</view>
        <view v-for="(v, i) in report.visits" :key="i" class="field"
          >{{ v.product }} · {{ v.visitors }} 人 · {{ v.views }} 次</view
        ></view
      >
      <button v-else class="primary" @click="run(true)">发布全部配置</button>
    </template></view
  >
</template>
<style scoped lang="scss">
@import '../../styles/merchant.scss';
</style>

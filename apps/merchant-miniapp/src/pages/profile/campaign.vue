<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import type { CampaignReport, StaffMember, ProductResponse } from '@saas/contracts';
import { campaign, staff } from '../../api/modules/merchant.api';
import { listProducts, listCategories } from '../../api/modules/product.api';
import { useAppTheme } from '../../composables/use-app-theme';
import StoreImage from '../../components/StoreImage.vue';
import {
  createMediaUploadSession,
  uploadMediaFile,
  confirmMediaUpload,
} from '../../api/modules/media.api';
import { inferMimeType } from '../../utils/media-url';
const local = ref<Record<string, string>>({});
const uploading = ref(false);
function choose(field: 'banner' | 'shareImage' | 'icon', categoryId?: string) {
  if (uploading.value || busy.value) return;
  uploading.value = true;
  error.value = '';
  uni.chooseImage({
    count: 1,
    sizeType: ['original'],
    success: async (result) => {
      try {
        const file = Array.isArray(result.tempFiles) ? result.tempFiles[0] : result.tempFiles;
        const path =
          typeof result.tempFilePaths === 'string' ? result.tempFilePaths : result.tempFilePaths[0];
        if (!file || !path) throw new Error('未获取到图片');
        const filename = ('name' in file && file.name) || path.split('/').pop() || 'store.jpg';
        const session = await createMediaUploadSession({
          purpose: 'storefront',
          fileName: filename,
          mimeType: inferMimeType(filename),
          sizeBytes: file.size,
        });
        void uni.showLoading({ title: '正在上传', mask: true });
        await uploadMediaFile(session, path, (progress) => {
          void uni.showLoading({ title: '上传 ' + progress + '%', mask: true });
        }).result;
        const asset = await confirmMediaUpload(session.id);
        const value = 'storefront:' + asset.id;
        const store = s.value;
        if (!store) return;
        local.value[value] = path;
        if (field === 'icon') {
          const item = store.categories.find((c) => c.id === categoryId);
          if (item) item.icon = value;
        } else store[field] = value;
      } catch (e) {
        error.value = e instanceof Error ? e.message : '图片上传失败';
      } finally {
        uploading.value = false;
        uni.hideLoading();
        if (error.value) void uni.showToast({ title: error.value, icon: 'none' });
      }
    },
    fail: (e: { errMsg: string }) => {
      uploading.value = false;
      if (!e.errMsg.includes('cancel')) void uni.showToast({ title: '无法选择图片', icon: 'none' });
    },
  });
}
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
function switchTab(i: number) {
  tab.value = i;
  void uni.pageScrollTo({ scrollTop: 0, duration: 0 });
}
function move(i: number, step: number) {
  const rows = s.value?.categories;
  if (rows?.[i + step]) rows.splice(i + step, 0, ...rows.splice(i, 1));
}
function addOffer() {
  s.value?.offers.push({ id: Date.now().toString(36), kind: 'fixed', minimum: '0', value: '' });
}
async function run(save = false) {
  if (busy.value || uploading.value) return;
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
      const active = cats.filter((c) => c.status === 'active' && !c.deletedAt);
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
    <view v-if="error" class="error" @click="run()">{{ error }} · 点击重新载入并放弃修改</view>
    <view v-if="busy">处理中…</view>
    <template v-if="report && s && !busy">
      <view class="tabs">
        <view
          v-for="(title, i) in tabs"
          :key="title"
          class="tab"
          :class="{ selected: i === tab }"
          @click="switchTab(i)"
          >{{ title }}</view
        >
      </view>
      <template v-if="tab === 0">
        <view class="panel">
          <view class="heading">店铺首页</view>
          <StoreImage
            label="首页横幅"
            :value="s.banner"
            :local="local[s.banner]"
            @choose="choose('banner')"
            @clear="s.banner = ''"
          />
          店铺公告<input
            v-model="s.announcement"
            class="field"
            maxlength="300"
            placeholder="输入营业时间或活动信息"
          />
          热搜词<input
            v-model="hot"
            maxlength="620"
            class="field"
            placeholder="多个关键词用逗号分隔"
          />
        </view>
        <view class="panel"
          ><view class="heading">微信分享</view> 分享标题<input
            v-model="s.shareTitle"
            class="field"
            maxlength="100"
            placeholder="好友收到的分享卡片标题"
          />
          <StoreImage
            label="分享图"
            :value="s.shareImage"
            :local="local[s.shareImage]"
            @choose="choose('shareImage')"
            @clear="s.shareImage = ''"
          />
        </view>
        <view class="panel"
          ><view class="heading">商品详情展示</view>
          <view class="line"
            >商品描述<up-switch v-model="s.showDescription" active-color="var(--theme-accent)"
          /></view>
          <view class="line"
            >详情图和视频<up-switch v-model="s.showMedia" active-color="var(--theme-accent)"
          /></view>
        </view>
        <view class="panel"
          ><view class="heading">分类顺序与图标</view>
          <view class="sub">{{
            s.categories.length ? '点击图标上传或更换，使用箭头调整展示顺序' : '暂无启用的分类'
          }}</view>
          <view v-for="(c, i) in s.categories" :key="c.id" class="line">
            <StoreImage
              compact
              :label="names[c.id] + '图标'"
              :value="c.icon"
              :local="local[c.icon]"
              @choose="choose('icon', c.id)"
              @clear="c.icon = ''"
            />
            <text class="grow">{{ names[c.id] }}</text>
            <view class="move" :class="{ off: i === 0 }" aria-label="上移" @click="move(i, -1)"
              ><image src="/static/merchant/up.png"
            /></view>
            <view
              class="move"
              :class="{ off: i === s.categories.length - 1 }"
              aria-label="下移"
              @click="move(i, 1)"
              ><image src="/static/merchant/down.png"
            /></view> </view
        ></view>
      </template>
      <template v-if="tab === 1">
        <view class="sub"
          >每组最多 50 件在售商品，勾选推荐后在首页优先展示。发布时移除已下架商品。</view
        >
        <view v-for="(g, i) in s.groups" :key="i" class="panel">
          <input v-model="g.name" class="field" placeholder="分组名称" />
          <view class="line"
            >首页推荐 <up-switch v-model="g.recommended" active-color="var(--theme-accent)"
          /></view>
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
      <view v-else class="dock"
        ><button class="primary" :disabled="uploading" @click="run(true)">
          {{ uploading ? '上传中…' : '发布全部配置' }}
        </button></view
      >
    </template></view
  >
</template>
<style scoped lang="scss">
@import '../../styles/merchant-manage.scss';
.tabs {
  position: sticky;
  top: 0;
  z-index: 5;
  padding: 8rpx;
}
.tab {
  flex: 1;
  text-align: center;
  line-height: 88rpx;
  font-size: 26rpx;
  border-radius: 16rpx;
}
.tab:nth-child(2) {
  flex: 1.5;
}
.selected,
.chosen {
  background: var(--theme-accent-soft);
  font-weight: 600;
}
.selected {
  background: var(--theme-text);
  color: var(--theme-bg);
}
.choice {
  display: inline-flex;
  padding: 0 24rpx;
  border-radius: 16rpx;
  margin: 8rpx 8rpx 16rpx 0;
  border: 1rpx solid var(--theme-border);
  font-size: 26rpx;
}
.chosen {
  border-color: var(--theme-accent);
  box-shadow: inset 6rpx 0 var(--theme-accent);
}
.sub {
  margin-bottom: 16rpx;
}
</style>

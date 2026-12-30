<script setup lang="ts">
import { computed, ref } from 'vue';

/* ================= 类型定义 ================= */

interface AddressItem {
  id: string;
  name: string;
  phone: string;
  region: string[]; // [省, 市, 区]
  detail: string;
  isDefault: boolean;
}

interface AddressForm {
  name: string;
  phone: string;
  region: string[];
  detail: string;
  isDefault: boolean;
}

/** uni picker(mode="region") change 事件 */
interface RegionChangeEvent {
  detail: {
    value: string[];
  };
}

/* ================= 常量与状态 ================= */

const PHONE_REG = /^1[3-9]\d{9}$/;

/** TODO(接口对接点)：列表数据替换为 GET /api/address 返回 */
const addressList = ref<AddressItem[]>([
  {
    id: 'addr_001',
    name: '林小满',
    phone: '13812345678',
    region: ['浙江省', '杭州市', '西湖区'],
    detail: '文三路 100 号 拾光公寓 3 幢 502 室',
    isDefault: true,
  },
  {
    id: 'addr_002',
    name: '林小满',
    phone: '13987654321',
    region: ['上海市', '上海市', '徐汇区'],
    detail: '漕溪北路 88 号 圣爱大厦 1201 室',
    isDefault: false,
  },
]);

const showForm = ref<boolean>(false);
/** 空串表示新增，否则为编辑中的地址 id */
const editingId = ref<string>('');

function createEmptyForm(): AddressForm {
  return { name: '', phone: '', region: [], detail: '', isDefault: false };
}

const form = ref<AddressForm>(createEmptyForm());

const formTitle = computed<string>(() => (editingId.value ? '编辑收货地址' : '新增收货地址'));

/* ================= 表单逻辑 ================= */

function onRegionChange(e: RegionChangeEvent): void {
  form.value.region = e.detail.value;
}

/** 校验表单，返回错误文案；空串表示通过 */
function validateForm(f: AddressForm): string {
  if (!f.name.trim()) return '请填写收货人姓名';
  if (!PHONE_REG.test(f.phone)) return '请填写正确的手机号';
  if (f.region.length !== 3) return '请选择所在地区';
  if (!f.detail.trim()) return '请填写详细地址';
  return '';
}

function openAddForm(): void {
  editingId.value = '';
  form.value = createEmptyForm();
  showForm.value = true;
}

function openEditForm(item: AddressItem): void {
  editingId.value = item.id;
  form.value = {
    name: item.name,
    phone: item.phone,
    region: [...item.region],
    detail: item.detail,
    isDefault: item.isDefault,
  };
  showForm.value = true;
}

function closeForm(): void {
  showForm.value = false;
}

/**
 * TODO(接口对接点)：
 * - 新增：POST /api/address，body 为 form 内容；
 * - 编辑：PUT /api/address/:id；
 * - 接口成功后重新拉取列表或以返回值更新本地状态。
 */
function saveAddress(): void {
  const errorMsg = validateForm(form.value);
  if (errorMsg) {
    uni.showToast({ title: errorMsg, icon: 'none' });
    return;
  }

  // 保证全列表只有一个默认地址
  if (form.value.isDefault) {
    addressList.value.forEach((addr) => {
      addr.isDefault = false;
    });
  }

  if (editingId.value) {
    const target = addressList.value.find((addr) => addr.id === editingId.value);
    if (target) {
      Object.assign(target, { ...form.value, region: [...form.value.region] });
    }
  } else {
    const isFirst = addressList.value.length === 0;
    addressList.value.unshift({
      id: `addr_${Date.now()}`,
      name: form.value.name.trim(),
      phone: form.value.phone,
      region: [...form.value.region],
      detail: form.value.detail.trim(),
      isDefault: form.value.isDefault || isFirst,
    });
  }

  closeForm();
  uni.showToast({ title: '已保存', icon: 'success' });
}

/* ================= 列表操作 ================= */

/** TODO(接口对接点)：PUT /api/address/:id/default */
function setDefault(item: AddressItem): void {
  if (item.isDefault) return;
  addressList.value.forEach((addr) => {
    addr.isDefault = addr.id === item.id;
  });
  uni.showToast({ title: '已设为默认', icon: 'success' });
}

/** TODO(接口对接点)：DELETE /api/address/:id */
function removeAddress(item: AddressItem): void {
  uni.showModal({
    title: '删除地址',
    content: `确定删除「${item.name}」的收货地址吗？`,
    confirmText: '删除',
    success: (res) => {
      if (!res.confirm) return;
      addressList.value = addressList.value.filter((addr) => addr.id !== item.id);
      // 删除的是默认地址时，顺延第一条为默认
      if (item.isDefault && addressList.value.length > 0) {
        const first = addressList.value[0]; if (first) first.isDefault = true;
      }
      uni.showToast({ title: '已删除', icon: 'success' });
    },
  });
}
</script>

<template>
  <view class="address-page">
    <scroll-view class="address-scroll" scroll-y enhanced show-scrollbar="false">
      <view class="address-list">
        <!-- 地址卡片 -->
        <view v-for="item in addressList" :key="item.id" class="addr-card">
          <view class="addr-card__main">
            <view class="addr-card__top">
              <text class="addr-card__name">{{ item.name }}</text>
              <text class="addr-card__phone">{{ item.phone }}</text>
              <text v-if="item.isDefault" class="addr-card__tag">默认</text>
            </view>
            <text class="addr-card__detail">
              {{ item.region.join(' ') }} {{ item.detail }}
            </text>
          </view>

          <view class="addr-card__actions">
            <view
              class="addr-card__default"
              :class="{ 'addr-card__default--on': item.isDefault }"
              @tap="setDefault(item)"
            >
              <view class="addr-card__radio"></view>
              <text class="addr-card__default-text">设为默认</text>
            </view>
            <view class="addr-card__ops">
              <text class="addr-card__op" @tap="openEditForm(item)">编辑</text>
              <text class="addr-card__op addr-card__op--danger" @tap="removeAddress(item)">删除</text>
            </view>
          </view>
        </view>

        <!-- 空状态 -->
        <view v-if="addressList.length === 0" class="empty">
          <view class="empty__pin"></view>
          <text class="empty__title">还没有收货地址</text>
          <text class="empty__desc">添加一个地址，好物才能送到你身边</text>
        </view>
      </view>
    </scroll-view>

    <!-- 底部新增按钮 -->
    <view class="footer">
      <button class="footer__btn" @tap="openAddForm">+ 新增收货地址</button>
    </view>

    <!-- 新增 / 编辑表单（底部弹层） -->
    <view v-if="showForm" class="form-mask" @tap="closeForm"></view>
    <view v-if="showForm" class="form-panel">
      <view class="form-panel__head">
        <text class="form-panel__title">{{ formTitle }}</text>
        <text class="form-panel__close" @tap="closeForm">×</text>
      </view>

      <view class="form-panel__body">
        <view class="field">
          <text class="field__label">收货人</text>
          <input
            v-model="form.name"
            class="field__input"
            type="text"
            placeholder="请填写姓名"
            placeholder-class="field__placeholder"
          />
        </view>

        <view class="field">
          <text class="field__label">手机号</text>
          <input
            v-model="form.phone"
            class="field__input"
            type="number"
            maxlength="11"
            placeholder="请填写 11 位手机号"
            placeholder-class="field__placeholder"
          />
        </view>

        <view class="field">
          <text class="field__label">所在地区</text>
          <picker mode="region" :value="form.region" @change="onRegionChange">
            <view class="field__picker" :class="{ 'field__picker--empty': form.region.length === 0 }">
              {{ form.region.length ? form.region.join(' ') : '请选择省 / 市 / 区' }}
            </view>
          </picker>
        </view>

        <view class="field field--column">
          <text class="field__label">详细地址</text>
          <textarea
            v-model="form.detail"
            class="field__textarea"
            placeholder="街道、楼牌号等详细信息"
            placeholder-class="field__placeholder"
            auto-height
          />
        </view>

        <view class="field field--switch">
          <text class="field__label">设为默认地址</text>
          <switch :checked="form.isDefault" color="#B8935E" @change="form.isDefault = !form.isDefault" />
        </view>
      </view>

      <button class="form-panel__save" @tap="saveAddress">保存</button>
    </view>
  </view>
</template>

<style scoped>
page {
  --theme-accent: #b8935e;
  --theme-accent-soft: rgba(184, 147, 94, 0.12);
  --theme-text: #1a1614;
  --theme-text-secondary: #6e6459;
  --theme-text-muted: #a79b8e;
  --theme-line: rgba(26, 22, 20, 0.08);
  --theme-danger: #c0524a;
  --theme-mask: rgba(26, 22, 20, 0.45);
  background: #fff;
}

.address-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #fff;
}

.address-scroll {
  flex: 1;
  overflow: hidden;
}

.address-list {
  padding: 24rpx 24rpx 220rpx;
}

/* ---- 地址卡片 ---- */
.addr-card {
  margin-bottom: 24rpx;
  padding: 28rpx;
  border: 1rpx solid var(--theme-line);
  border-radius: 24rpx;
  background: #fff;
}

.addr-card__top {
  display: flex;
  align-items: center;
}

.addr-card__name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.addr-card__phone {
  margin-left: 20rpx;
  font-size: 26rpx;
  color: var(--theme-text-secondary);
}

.addr-card__tag {
  margin-left: 16rpx;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
  color: var(--theme-accent);
  background: var(--theme-accent-soft);
}

.addr-card__detail {
  display: block;
  margin-top: 16rpx;
  font-size: 26rpx;
  line-height: 1.6;
  color: var(--theme-text-secondary);
}

.addr-card__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid var(--theme-line);
}

.addr-card__default {
  display: flex;
  align-items: center;
}

.addr-card__radio {
  width: 28rpx;
  height: 28rpx;
  margin-right: 12rpx;
  border-radius: 50%;
  border: 2rpx solid var(--theme-text-muted);
}

.addr-card__default--on .addr-card__radio {
  border-color: var(--theme-accent);
  background: radial-gradient(circle, var(--theme-accent) 45%, transparent 50%);
}

.addr-card__default-text {
  font-size: 24rpx;
  color: var(--theme-text-secondary);
}

.addr-card__ops {
  display: flex;
  gap: 32rpx;
}

.addr-card__op {
  font-size: 26rpx;
  color: var(--theme-text-secondary);
}

.addr-card__op--danger {
  color: var(--theme-danger);
}

/* ---- 空状态 ---- */
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 140rpx 0 40rpx;
}

.empty__pin {
  width: 72rpx;
  height: 72rpx;
  margin-bottom: 36rpx;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  border: 4rpx solid var(--theme-accent);
  background: var(--theme-accent-soft);
}

.empty__title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.empty__desc {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--theme-text-muted);
}

/* ---- 底部按钮 ---- */
.footer {
  flex-shrink: 0;
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--theme-line);
  background: #fff;
}

.footer__btn {
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  font-size: 30rpx;
  color: #fff;
  background: var(--theme-accent);
}

.footer__btn::after {
  border: none;
}

/* ---- 表单弹层 ---- */
.form-mask {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: var(--theme-mask);
}

.form-panel {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 99;
  max-height: 84vh;
  padding: 32rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  border-radius: 32rpx 32rpx 0 0;
  background: #fff;
  overflow-y: auto;
}

.form-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.form-panel__title {
  font-size: 32rpx;
  font-weight: 600;
  color: var(--theme-text);
}

.form-panel__close {
  padding: 8rpx 16rpx;
  font-size: 44rpx;
  line-height: 1;
  color: var(--theme-text-muted);
}

.field {
  display: flex;
  align-items: center;
  padding: 24rpx 0;
  border-bottom: 1rpx solid var(--theme-line);
}

.field--column {
  flex-direction: column;
  align-items: stretch;
}

.field--switch {
  justify-content: space-between;
  border-bottom: none;
}

.field__label {
  flex-shrink: 0;
  width: 160rpx;
  font-size: 28rpx;
  color: var(--theme-text);
}

.field--column .field__label {
  width: auto;
  margin-bottom: 16rpx;
}

.field__input {
  flex: 1;
  font-size: 28rpx;
  color: var(--theme-text);
}

.field__picker {
  flex: 1;
  font-size: 28rpx;
  color: var(--theme-text);
}

.field__picker--empty {
  color: var(--theme-text-muted);
}

.field__textarea {
  width: 100%;
  min-height: 120rpx;
  padding: 20rpx;
  border-radius: 16rpx;
  font-size: 28rpx;
  color: var(--theme-text);
  background: var(--theme-accent-soft);
  box-sizing: border-box;
}

.field__placeholder {
  color: var(--theme-text-muted);
}

.form-panel__save {
  margin-top: 24rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  font-size: 30rpx;
  color: #fff;
  background: var(--theme-accent);
}

.form-panel__save::after {
  border: none;
}
</style>

import { storefrontAssetId } from '@saas/contracts';
import { ConflictException } from '@nestjs/common';
import type { StoreCampaign, Offer } from '@saas/contracts';
function check(ok: unknown): asserts ok {
  if (!ok) throw new ConflictException('请检查店铺配置、图片链接、分组及券面值');
}
function str(x: string, max = 100): string {
  check(typeof x === 'string' && x.length <= max);
  return x.trim();
}
function url(x: string): string {
  const v = str(x, 1024);
  check(!v || storefrontAssetId(v) || /^https:\/\/[^\s]+$/i.test(v));
  return v;
}
function flag(x: boolean): boolean {
  check(typeof x === 'boolean');
  return x;
}
function list<T>(x: T[], max = 100): T[] {
  check(Array.isArray(x) && x.length <= max && x.every(Boolean));
  return x;
}
function unique(x: string[]): string[] {
  check(new Set(x).size === x.length);
  return x;
}
export function uuid(x: string): string {
  check(/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/.test(str(x)));
  return x.trim();
}
export function terms(o: Offer): Offer {
  check(
    o &&
      /^[\w-]{1,64}$/.test(str(o.id)) &&
      [o.minimum, o.value].every((v) => /^\d{1,9}(\.\d{1,2})?$/.test(str(v))) &&
      Number(o.value) > 0,
  );
  check(
    o.kind === 'fixed' ||
      (o.kind === 'percent' && Number.isInteger(Number(o.value)) && Number(o.value) < 100),
  );
  return { id: o.id.trim(), kind: o.kind, minimum: o.minimum.trim(), value: o.value.trim() };
}
export function normalize(c: StoreCampaign): StoreCampaign {
  check(c && Number.isSafeInteger(c.revision) && c.storefront);
  const s = c.storefront;
  const groups = list(s.groups, 30).map((g) => ({
    name: str(g.name, 30),
    recommended: flag(g.recommended),
    productIds: unique(list(g.productIds, 50).map(uuid)),
  }));
  unique(groups.map((g) => g.name));
  check(groups.every((g) => g.name));
  const categories = list(s.categories, 300).map((g) => ({ id: uuid(g.id), icon: url(g.icon) }));
  unique(categories.map((g) => g.id));
  const offers = list(s.offers, 30).map(terms);
  unique(offers.map((o) => o.id));
  return {
    revision: c.revision,
    sellers: unique(list(c.sellers, 300).map(uuid)),
    storefront: {
      groups,
      categories,
      offers,
      banner: url(s.banner),
      announcement: str(s.announcement, 300),
      hotWords: unique(
        list(s.hotWords, 20)
          .map((w) => str(w, 30))
          .filter(Boolean),
      ),
      shareTitle: str(s.shareTitle),
      shareImage: url(s.shareImage),
      showDescription: flag(s.showDescription),
      showMedia: flag(s.showMedia),
    },
  };
}
export function campaign(settings: unknown): StoreCampaign {
  const saved = (settings as { campaign?: StoreCampaign } | null)?.campaign;
  return saved
    ? normalize(saved)
    : {
        revision: 0,
        sellers: [],
        storefront: {
          groups: [],
          categories: [],
          offers: [],
          banner: '',
          announcement: '',
          hotWords: [],
          shareTitle: '',
          shareImage: '',
          showDescription: true,
          showMedia: true,
        },
      };
}

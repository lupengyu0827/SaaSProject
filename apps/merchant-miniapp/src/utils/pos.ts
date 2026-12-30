/** 折扣按分计算，半分进一。 */
export function discountedPrice(price: string, percent: number): string {
  const cents = Math.round(Number(price) * 100);
  const result = Math.round((cents * percent) / 100);
  return Math.floor(result / 100) + '.' + String(result % 100).padStart(2, '0');
}

// 满月龄计算(首页"可爱时光"/导出相册统计共用)。
// 修复史:旧实现 (年差×12+月差) 只比月份号无视"日",2025-07-26 → 2026-09-02
// 会被算成 14 个月(1岁2个月);正确答案是 13 个月(1岁1个月)——
// 第 2 个整月要到 09-26 才满,不满一个月不计入。

/** 从 start 到 end 经历的"完整月"数:年月差基础上,若 end 的日未追上 start 的日则减 1。 */
export function computeFullMonths(start: Date, end: Date): number {
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth())
  if (end.getDate() < start.getDate()) months -= 1
  return Math.max(0, months)
}

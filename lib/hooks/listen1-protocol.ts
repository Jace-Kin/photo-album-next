// Listen1 iframe 调用协议(从 useListen1Bridge 抽出的纯逻辑层):
// 以依赖注入方式接收 iframe 的 doc/angular,不持有 React 状态,可被单元测试直接驱动。
// 协议要点(历史踩坑沉淀,改动前先看 tests/listen1-protocol.test.ts 锁定的行为):
// - NavigationController 在桌面/移动两布局分支各有一个实例,导航调用必须遍历所有实例;
// - scope 方法调用后需延迟 $apply 触发脏检查;$apply 失败($digest 进行中)时降级 $evalAsync;
// - 部分操作(back/toggleNowPlaying)绕过脏检查直接改 scope 属性,由 ContentView 轮询兜底。

export interface AngularScopeLike {
  [key: string]: unknown
  $apply?: (fn?: () => void) => void
  $evalAsync?: (fn: () => void) => void
}

export interface AngularLite {
  element: (el: unknown) => { scope: () => AngularScopeLike | null | undefined }
}

export interface DocLite {
  querySelector: (selector: string) => unknown | null
  querySelectorAll: (selector: string) => ArrayLike<unknown>
}

const NAV_SELECTOR = '[ng-controller="NavigationController"]'

/** seek 比例钳制到 [0,1];音量钳制到 [0,100]。 */
export function clampSeekRatio(ratio: number): number {
  return Math.max(0, Math.min(1, ratio))
}

export function clampVolume(vol: number): number {
  return Math.max(0, Math.min(100, vol))
}

/**
 * 安全调 scope 方法:取 ng-controller 元素 scope,先 $apply 包裹执行,
 * $apply 抛错($digest 进行中)则降级 $evalAsync。返回 fn 的结果;任何一步失败返回 undefined。
 */
export function runWithScope<T>(
  doc: DocLite,
  angular: AngularLite,
  controllerAttr: string,
  fn: (scope: AngularScopeLike) => T,
): T | undefined {
  try {
    const el =
      doc.querySelector(`[ng-controller="${controllerAttr}"]`) ||
      doc.querySelector(`[ng-controller^="${controllerAttr}"]`)
    if (!el) return undefined
    const scope = angular.element(el).scope()
    if (!scope) return undefined
    let result: T | undefined
    try {
      scope.$apply?.(() => {
        result = fn(scope)
      })
    } catch {
      // $apply 失败时用 $evalAsync 兜底
      scope.$evalAsync?.(() => {
        result = fn(scope)
      })
    }
    return result
  } catch {
    return undefined
  }
}

/**
 * 遍历所有 NavigationController 实例执行 invoke,并对每个实例延迟触发 $apply。
 * 单实例缺方法/缺 scope 均安全跳过,不中断其他实例。
 */
export function broadcastNav(
  doc: DocLite,
  angular: AngularLite,
  invoke: (scope: AngularScopeLike) => void,
): void {
  try {
    Array.from(doc.querySelectorAll(NAV_SELECTOR)).forEach((el) => {
      const scope = angular.element(el).scope()
      if (!scope) return
      invoke(scope)
      setTimeout(() => {
        try {
          scope.$apply?.()
        } catch {
          // ignore
        }
      }, 0)
    })
  } catch {
    // ignore
  }
}

/** 在所有 NavigationController 实例上按名调用方法(存在才调),随后各自 $apply。 */
export function callNavOnAllScopes(
  doc: DocLite,
  angular: AngularLite,
  method: string,
  ...args: unknown[]
): void {
  broadcastNav(doc, angular, (scope) => {
    const fn = scope[method] as ((...a: unknown[]) => void) | undefined
    if (typeof fn === 'function') fn.call(scope, ...args)
  })
}

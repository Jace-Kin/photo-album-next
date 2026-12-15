// Node 26 会暴露一个不可用的全局 localStorage（只有传 --localstorage-file 才可用）。
// jsdom 环境本应提供 window.localStorage，但 Node 的全局属性会遮蔽它，导致
// zustand/persist 在测试里读 localStorage 时崩溃。这里在所有测试环境补一个
// 内存实现；jsdom 已提供时保持原实现不动。
if (typeof globalThis.localStorage === 'undefined') {
  const data = new Map<string, string>()
  const storage = {
    get length() {
      return data.size
    },
    clear() {
      data.clear()
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null
    },
    removeItem(key: string) {
      data.delete(key)
    },
    setItem(key: string, value: string) {
      data.set(key, String(value))
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: false,
  })
}

export {}

# Checklist

- [x] 不再出现 "Cannot update a component while rendering a different component" 错误
  - onIndexChange 不在 setState 回调中调用
  - onIndexChange 在 useEffect 中调用

- [x] 补色效果仍然正确匹配背景图片
  - currentIndex 变化时正确触发 onIndexChange
  - 传递正确的媒体元素引用

# Tasks

- [x] Task 1: 修改 BannerSlider 的 onIndexChange 回调签名
  - [x] SubTask 1.1: 修改 BannerSliderProps 接口，添加 mediaElement 和 mediaType 参数
  - [x] SubTask 1.2: 修改 useImperativeHandle 中的 getCurrentMediaElement 逻辑
  - [x] SubTask 1.3: 在 setInterval 回调中直接获取新的媒体元素并传递给 onIndexChange

- [x] Task 2: 修改 page.tsx 的 handleIndexChange 处理逻辑
  - [x] SubTask 2.1: 更新 handleIndexChange 接收新的参数
  - [x] SubTask 2.2: 直接使用传入的 mediaElement 和 mediaType

- [x] Task 3: 测试验证
  - [x] SubTask 3.1: 验证补色效果与当前背景图片匹配
  - [x] SubTask 3.2: 验证过渡动画正常工作

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 2]

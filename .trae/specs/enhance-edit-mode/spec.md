# 增强编辑模式功能 Spec

## Why
当前编辑模式功能有限，仅支持单张照片的编辑和删除。需要增强编辑模式，支持保存/撤销/关闭操作、照片拖拽排序、上传照片/视频，并将修改同步到代码文件，实现真正的可视化编辑功能。

## What Changes
- 编辑模式下新增保存、撤销、关闭按钮
- 编辑模式下支持拖拽调整照片顺序
- 编辑模式下支持上传照片或视频到本地目录
- 上传时显示编辑信息窗口
- 退出编辑模式时将修改同步写入 `public/data/photos.json` 文件
- 添加修改状态追踪，有修改时提示用户保存

## Impact
- Affected code: 
  - `components/header/ActionButtons.tsx` - 添加编辑模式控制按钮
  - `components/gallery/PhotoGrid.tsx` - 添加拖拽排序功能
  - `components/editor/EditPanel.tsx` - 支持新上传文件的编辑
  - `lib/store.ts` - 添加编辑状态管理
  - `app/api/photos/route.ts` - 添加写入和上传 API
  - `app/gallery/page.tsx` - 集成编辑模式逻辑
- Affected data: 
  - `public/data/photos.json`
  - `public/photos/` 目录

## ADDED Requirements

### Requirement: 编辑模式控制按钮
系统应在编辑模式下提供保存、撤销、关闭按钮。

#### Scenario: 进入编辑模式
- **WHEN** 用户点击编辑按钮进入编辑模式
- **THEN** 显示保存、撤销、关闭、上传按钮，隐藏原编辑按钮

#### Scenario: 保存修改
- **WHEN** 用户点击保存按钮
- **THEN** 将所有修改写入 photos.json 文件，显示保存成功提示

#### Scenario: 撤销修改
- **WHEN** 用户点击撤销按钮
- **THEN** 恢复到上次保存的状态，清除所有未保存的修改

#### Scenario: 关闭编辑模式
- **WHEN** 用户点击关闭按钮且有未保存修改
- **THEN** 提示用户是否保存修改

### Requirement: 照片拖拽排序
系统应支持在编辑模式下拖拽调整照片顺序。

#### Scenario: 拖拽照片
- **WHEN** 用户在编辑模式下拖拽照片
- **THEN** 照片位置实时更新，记录顺序变化

#### Scenario: 排序结果
- **WHEN** 用户保存修改
- **THEN** 新的照片顺序写入 photos.json

### Requirement: 上传照片或视频
系统应支持在编辑模式下上传照片或视频到本地目录。

#### Scenario: 选择上传文件
- **WHEN** 用户点击上传按钮
- **THEN** 打开文件选择器，支持选择图片(jpg, jpeg, png, gif, webp)和视频(mp4, webm, mov)

#### Scenario: 上传并编辑信息
- **WHEN** 用户选择文件后
- **THEN** 显示编辑信息窗口（同现有编辑窗口），用户可填写描述、标签等信息

#### Scenario: 确认上传
- **WHEN** 用户在编辑窗口点击保存
- **THEN** 文件保存到 `public/photos/` 目录，信息添加到 photos.json

#### Scenario: 文件同步
- **WHEN** 上传完成
- **THEN** 本地文件和 photos.json 同步更新，影集实时显示新上传的内容

### Requirement: 修改状态追踪
系统应追踪编辑模式下的所有修改。

#### Scenario: 追踪修改
- **WHEN** 用户进行任何编辑操作（编辑、删除、排序、上传）
- **THEN** 标记为有未保存修改

#### Scenario: 退出提示
- **WHEN** 用户尝试退出编辑模式且有未保存修改
- **THEN** 显示确认对话框询问是否保存

## Implementation Notes
- 使用 `@dnd-kit/core` 和 `@dnd-kit/sortable` 实现拖拽排序
- 创建 POST /api/photos/upload 端点处理文件上传
- 创建 PUT /api/photos 端点写入 photos.json
- 使用 FormData 处理文件上传
- 上传时使用 sharp 读取图片元数据
- 使用 Zustand 管理编辑状态和原始数据快照
- 添加确认对话框组件处理退出提示

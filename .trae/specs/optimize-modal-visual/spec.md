# 彻底统一背景色（移除渐变遮罩））Spec

## Why

欢迎文字背景网格上有一个半透明的渐变遮罩层 `bg-gradient-to-b from-white/70 via-white/60 to-white/80`）， 这个遮罩层会让背景看起来不是纯白，与标题栏的纯白背景有色差。

## What Changes

* 移除渐变遮罩层

* 直接使用纯白色背景

## Impact

* Affected code:

  * `components/welcome/PhotoCollageBackground.tsx` - 移除渐变遮罩层

## ADDED Requirements

### Requirement: 纯白背景

系统应确保背景网格使用纯白色背景，无渐变遮罩。

#### Scenario: 背景显示

* **WHEN** 用户查看欢迎区域时

* **THEN** 背景网格显示纯白色，与标题栏一致


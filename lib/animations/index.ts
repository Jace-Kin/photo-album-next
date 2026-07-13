export type TimingType = 'instant' | 'fast' | 'normal' | 'slow' | 'slower'
export type EasingType = 'default' | 'in' | 'out' | 'in-out' | 'bounce'

export interface AnimationConfig {
  timing?: TimingType
  easing?: EasingType
  properties?: string[]
}

export const TIMING: Record<TimingType, string> = {
  instant: 'var(--transition-instant, 100ms)',
  fast: 'var(--transition-fast, 150ms)',
  normal: 'var(--transition-normal, 250ms)',
  slow: 'var(--transition-slow, 400ms)',
  slower: 'var(--transition-slower, 600ms)',
}

export const TIMING_MS: Record<TimingType, number> = {
  instant: 100,
  fast: 150,
  normal: 250,
  slow: 400,
  slower: 600,
}

export const EASING: Record<EasingType, string> = {
  default: 'var(--ease-default, cubic-bezier(0.4, 0, 0.2, 1))',
  in: 'var(--ease-in, cubic-bezier(0.4, 0, 1, 1))',
  out: 'var(--ease-out, cubic-bezier(0, 0, 0.2, 1))',
  'in-out': 'var(--ease-in-out, cubic-bezier(0.4, 0, 0.2, 1))',
  bounce: 'var(--ease-bounce, cubic-bezier(0.68, -0.55, 0.265, 1.55))',
}

export function getTransition(timing: TimingType = 'normal'): string {
  return TIMING[timing]
}

export function getTransitionMs(timing: TimingType = 'normal'): number {
  return TIMING_MS[timing]
}

export function getEasing(type: EasingType = 'default'): string {
  return EASING[type]
}

export function createTransition(
  properties: string[] = ['all'],
  timing: TimingType = 'normal',
  easing: EasingType = 'default'
): string {
  const duration = getTransition(timing)
  const easingFn = getEasing(easing)
  
  return properties
    .map(prop => `${prop} ${duration} ${easingFn}`)
    .join(', ')
}

export function createAnimation(
  name: string,
  timing: TimingType = 'normal',
  easing: EasingType = 'default',
  fillMode: 'none' | 'forwards' | 'backwards' | 'both' = 'both'
): string {
  const duration = getTransition(timing)
  const easingFn = getEasing(easing)
  
  return `${name} ${duration} ${easingFn} ${fillMode}`
}

export const transitions = {
  fadeIn: createAnimation('fadeIn', 'normal', 'out'),
  fadeOut: createAnimation('fadeOut', 'fast', 'in'),
  slideUp: createAnimation('slideUp', 'normal', 'out'),
  slideDown: createAnimation('slideDown', 'normal', 'out'),
  scaleIn: createAnimation('scaleIn', 'fast', 'bounce'),
  scaleOut: createAnimation('scaleOut', 'fast', 'in'),
}

export const css = {
  transition: {
    all: createTransition(['all'], 'normal', 'default'),
    fast: createTransition(['all'], 'fast', 'default'),
    slow: createTransition(['all'], 'slow', 'default'),
    transform: createTransition(['transform', 'opacity'], 'normal', 'out'),
    colors: createTransition(['color', 'background-color', 'border-color'], 'fast', 'default'),
  },
}

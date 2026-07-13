export type IslandPriority = 'high' | 'medium' | 'low';

export type IslandLoadingStrategy = 'eager' | 'lazy' | 'viewport';

export interface IslandConfig {
  id: string;
  priority?: IslandPriority;
  loading?: IslandLoadingStrategy;
  suspenseFallback?: React.ReactNode;
  rootMargin?: string;
  threshold?: number;
  ssr?: boolean;
}

export interface IslandProps<T = unknown> {
  config: IslandConfig;
  children?: React.ReactNode;
  data?: T;
}

export interface IslandComponentProps<T = unknown> {
  'data-island'?: string;
  'data-island-priority'?: IslandPriority;
  'data-island-loading'?: IslandLoadingStrategy;
  data?: T;
  children?: React.ReactNode;
}

export interface IslandRegistryEntry {
  id: string;
  component: React.ComponentType<IslandComponentProps>;
  config: IslandConfig;
}

export type IslandWrapperProps<P = unknown> = P & {
  islandId?: string;
  islandPriority?: IslandPriority;
};

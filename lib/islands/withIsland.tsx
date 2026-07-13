'use client';

import React, { forwardRef, memo } from 'react';
import type {
  IslandConfig,
  IslandComponentProps,
  IslandPriority,
  IslandLoadingStrategy,
} from './types';

export interface WithIslandOptions {
  config: IslandConfig;
}

export function withIsland<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  options: WithIslandOptions
) {
  const { config } = options;
  const { id, priority = 'medium', loading = 'lazy', ssr = true } = config;

  const IslandComponent = forwardRef<HTMLElement, P & IslandComponentProps>(
    (props, ref) => {
      const { data, ...restProps } = props as P & IslandComponentProps;

      const islandProps: IslandComponentProps & { ref?: React.Ref<HTMLElement> } = {
        'data-island': id,
        'data-island-priority': priority,
        'data-island-loading': loading,
        ref,
      };

      if (data !== undefined) {
        islandProps.data = data;
      }

      return (
        <WrappedComponent
          {...(restProps as P)}
          {...islandProps}
        />
      );
    }
  );

  IslandComponent.displayName = `withIsland(${WrappedComponent.displayName || WrappedComponent.name || 'Component'})`;

  const MemoizedIslandComponent = memo(IslandComponent);

  (MemoizedIslandComponent as typeof MemoizedIslandComponent & { islandConfig: IslandConfig }).islandConfig = config;

  return MemoizedIslandComponent;
}

export function createIsland<P extends object>(
  component: React.ComponentType<P>,
  config: IslandConfig
) {
  return withIsland(component, { config });
}

export function getIslandMetadata(
  component: unknown
): IslandConfig | undefined {
  if (
    component &&
    typeof component === 'object' &&
    'islandConfig' in component
  ) {
    return (component as { islandConfig: IslandConfig }).islandConfig;
  }
  return undefined;
}

export const IslandPriorityValues: IslandPriority[] = ['high', 'medium', 'low'];
export const IslandLoadingValues: IslandLoadingStrategy[] = ['eager', 'lazy', 'viewport'];

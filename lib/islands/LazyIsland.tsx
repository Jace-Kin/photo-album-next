'use client';

import React, {
  lazy,
  Suspense,
  useEffect,
  useState,
  useRef,
  useCallback,
  type ComponentType,
} from 'react';
import type { IslandConfig, IslandComponentProps } from './types';

export interface LazyIslandProps {
  loader: () => Promise<{ default: ComponentType<IslandComponentProps> }>;
  config: IslandConfig;
  fallback?: React.ReactNode;
  children?: React.ReactNode;
  data?: unknown;
  className?: string;
  style?: React.CSSProperties;
}

function DefaultFallback() {
  return (
    <div
      className="island-skeleton"
      style={{
        width: '100%',
        height: '100%',
        minHeight: '1rem',
        backgroundColor: 'var(--skeleton-bg, rgba(128, 128, 128, 0.1))',
        borderRadius: 'var(--skeleton-radius, 0.25rem)',
        animation: 'island-pulse 1.5s ease-in-out infinite',
      }}
    />
  );
}

function ViewportDetector({
  children,
  onEnter,
  rootMargin = '100px',
  threshold = 0.1,
}: {
  children: React.ReactNode;
  onEnter: () => void;
  rootMargin?: string;
  threshold?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || hasEntered) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setHasEntered(true);
            onEnter();
            observer.disconnect();
          }
        });
      },
      { rootMargin, threshold }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [onEnter, rootMargin, threshold, hasEntered]);

  return <div ref={ref}>{children}</div>;
}

export const LazyIsland: React.FC<LazyIslandProps> = ({
  loader,
  config,
  fallback,
  children,
  data,
  className,
  style,
}) => {
  const { id, priority = 'medium', loading = 'lazy', rootMargin = '100px', threshold = 0.1 } = config;

  const [LazyComponent, setLazyComponent] = useState<ComponentType<IslandComponentProps> | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const loadComponent = useCallback(() => {
    if (LazyComponent) return;

    loader()
      .then((module) => {
        setLazyComponent(() => module.default);
      })
      .catch((err) => {
        setError(err);
      });
  }, [LazyComponent, loader]);

  useEffect(() => {
    if (loading === 'eager') {
      loadComponent();
    }
  }, [loading, loadComponent]);

  const fallbackContent = fallback ?? <DefaultFallback />;

  const islandAttributes = {
    'data-island': id,
    'data-island-priority': priority,
    'data-island-loading': loading,
    className,
    style,
  };

  if (error) {
    return (
      <div {...islandAttributes} data-island-error="true">
        <div style={{ color: 'var(--error-color, red)' }}>
          Failed to load island: {id}
        </div>
      </div>
    );
  }

  if (loading === 'viewport') {
    if (!LazyComponent) {
      return (
        <div {...islandAttributes}>
          <ViewportDetector
            onEnter={loadComponent}
            rootMargin={rootMargin}
            threshold={threshold}
          >
            {fallbackContent}
          </ViewportDetector>
        </div>
      );
    }

    return (
      <Suspense fallback={fallbackContent}>
        <div {...islandAttributes}>
          <LazyComponent data={data}>{children}</LazyComponent>
        </div>
      </Suspense>
    );
  }

  if (loading === 'lazy' && !LazyComponent) {
    return <div {...islandAttributes}>{fallbackContent}</div>;
  }

  if (!LazyComponent) {
    return <div {...islandAttributes}>{fallbackContent}</div>;
  }

  return (
    <Suspense fallback={fallbackContent}>
      <div {...islandAttributes}>
        <LazyComponent data={data}>{children}</LazyComponent>
      </div>
    </Suspense>
  );
};

export default LazyIsland;

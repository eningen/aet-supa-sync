export function createResource<T>(load: () => Promise<T>, initial: T, options?: { ttl?: number; retry?: number; now?: () => number }): {
  refresh(): Promise<T>;
  peek(): T;
  loaded(): boolean;
  ready(budget?: number): Promise<T>;
};
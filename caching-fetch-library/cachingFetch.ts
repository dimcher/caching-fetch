// You may edit this file, add new files to support this file,
// and/or add new dependencies to the project as you see fit.
// However, you must not change the surface API presented from this file,
// and you should not need to change any other files in the project to complete the challenge

import { useEffect, useSyncExternalStore } from 'react';

type CacheEntry = {
  isLoading: boolean;
  data: unknown;
  error: Error | null;
  promise?: Promise<void>;
};

type SerializedEntry = [url: string, data: unknown];

const LOADING_ENTRY: CacheEntry = { isLoading: true, data: null, error: null };

const cache = new Map<string, CacheEntry>();
const listeners = new Set<() => void>();

const notifyListeners = (): void => {
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const readEntry = (url: string): CacheEntry => cache.get(url) ?? LOADING_ENTRY;

const writeEntry = (url: string, entry: CacheEntry): void => {
  cache.set(url, entry);
  notifyListeners();
};

const toError = (reason: unknown): Error =>
  reason instanceof Error ? reason : new Error(String(reason));

const requestJson = async (url: string): Promise<unknown> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request to ${url} failed with status ${response.status}`);
  }
  return response.json();
};

const startRequest = (url: string): Promise<void> => {
  const promise = requestJson(url).then(
    (data) => writeEntry(url, { isLoading: false, data, error: null }),
    (reason) =>
      writeEntry(url, { isLoading: false, data: null, error: toError(reason) }),
  );
  writeEntry(url, { ...LOADING_ENTRY, promise });
  return promise;
};

/**
 * Starts at most one request per url: later callers share the pending
 * promise, and a settled entry is returned as is without a new request.
 */
const loadIntoCache = (url: string): Promise<void> => {
  const existing = cache.get(url);
  if (!existing) return startRequest(url);
  return existing.promise ?? Promise.resolve();
};

const isSettledSuccess = (entry: CacheEntry): boolean =>
  !entry.isLoading && entry.error === null;

const collectSuccessfulEntries = (): SerializedEntry[] =>
  Array.from(cache)
    .filter(([, entry]) => isSettledSuccess(entry))
    .map(([url, entry]) => [url, entry.data]);

type UseCachingFetch = (url: string) => {
  isLoading: boolean;
  data: unknown;
  error: Error | null;
};

export const useCachingFetch: UseCachingFetch = (url) => {
  const getSnapshot = () => readEntry(url);
  const entry = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void loadIntoCache(url);
  }, [url]);

  return { isLoading: entry.isLoading, data: entry.data, error: entry.error };
};

export const preloadCachingFetch = async (url: string): Promise<void> => {
  await loadIntoCache(url);
};

export const serializeCache = (): string =>
  JSON.stringify(collectSuccessfulEntries());

export const initializeCache = (serializedCache: string): void => {
  const entries: SerializedEntry[] = JSON.parse(serializedCache);
  entries.forEach(([url, data]) =>
    writeEntry(url, { isLoading: false, data, error: null }),
  );
};

export const wipeCache = (): void => {
  cache.clear();
  notifyListeners();
};

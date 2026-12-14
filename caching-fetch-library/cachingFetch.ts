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

/**
 * 1. Implement a caching fetch hook. The hook should return an object with the following properties:
 * - isLoading: a boolean that is true when the fetch is in progress and false otherwise
 * - data: the data returned from the fetch, or null if the fetch has not completed
 * - error: an error object if the fetch fails, or null if the fetch is successful
 *
 * This hook is called three times on the client:
 *  - 1 in App.tsx
 *  - 2 in Person.tsx
 *  - 3 in Name.tsx
 *
 * Acceptance Criteria:
 * 1. The application at /appWithoutSSRData should properly render, with JavaScript enabled, you should see a list of people.
 * 2. You should only see 1 network request in the browser's network tab when visiting the /appWithoutSSRData route.
 * 3. You have not changed any code outside of this file to achieve this.
 * 4. This file passes a type-check.
 *
 */
export const useCachingFetch: UseCachingFetch = (url) => {
  const getSnapshot = () => readEntry(url);
  const entry = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void loadIntoCache(url);
  }, [url]);

  return { isLoading: entry.isLoading, data: entry.data, error: entry.error };
};

/**
 * 2. Implement a preloading caching fetch function. The function should fetch the data.
 *
 * This function will be called once on the server before any rendering occurs.
 *
 * Any subsequent call to useCachingFetch should result in the returned data being available immediately.
 * Meaning that the page should be completely serverside rendered on /appWithSSRData
 *
 * Acceptance Criteria:
 * 1. The application at /appWithSSRData should properly render, with JavaScript disabled, you should see a list of people.
 * 2. You have not changed any code outside of this file to achieve this.
 * 3. This file passes a type-check.
 *
 */
export const preloadCachingFetch = async (url: string): Promise<void> => {
  await loadIntoCache(url);
};

/**
 * 3.1 Implement a serializeCache function that serializes the cache to a string.
 * 3.2 Implement an initializeCache function that initializes the cache from a serialized cache string.
 *
 * Together, these two functions will help the framework transfer your cache to the browser.
 *
 * The framework will call `serializeCache` on the server to serialize the cache to a string and inject it into the dom.
 * The framework will then call `initializeCache` on the browser with the serialized cache string to initialize the cache.
 *
 * Acceptance Criteria:
 * 1. The application at /appWithSSRData should properly render, with JavaScript enabled, you should see a list of people.
 * 2. You should not see any network calls to the people API when visiting the /appWithSSRData route.
 * 3. You have not changed any code outside of this file to achieve this.
 * 4. This file passes a type-check.
 *
 */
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

import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  initializeCache,
  preloadCachingFetch,
  serializeCache,
  useCachingFetch,
  wipeCache,
} from './cachingFetch';

const URL = 'https://example.com/people';
const PEOPLE = [{ first: 'Ada', last: 'Lovelace' }];

const stubFetch = () => {
  const fetchMock = vi.fn(
    async () =>
      ({ ok: true, status: 200, json: async () => PEOPLE }) as Response,
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const useThreeCallers = () => [
  useCachingFetch(URL),
  useCachingFetch(URL),
  useCachingFetch(URL),
];

describe('cachingFetch', () => {
  beforeEach(() => wipeCache());
  afterEach(() => vi.unstubAllGlobals());

  it('sends one request when several components ask for the same url', async () => {
    const fetchMock = stubFetch();
    const { result } = renderHook(useThreeCallers);

    await waitFor(() => expect(result.current[0].isLoading).toBe(false));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    result.current.forEach((call) => expect(call.data).toEqual(PEOPLE));
  });

  it('returns preloaded data on the first render', async () => {
    stubFetch();
    await preloadCachingFetch(URL);

    const { result } = renderHook(() => useCachingFetch(URL));

    expect(result.current).toEqual({ isLoading: false, data: PEOPLE, error: null });
  });

  it('restores a serialized cache without a new request', async () => {
    const fetchMock = stubFetch();
    await preloadCachingFetch(URL);
    const serialized = serializeCache();
    wipeCache();

    initializeCache(serialized);
    const { result } = renderHook(() => useCachingFetch(URL));

    expect(result.current.data).toEqual(PEOPLE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

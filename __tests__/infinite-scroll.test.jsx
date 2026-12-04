import { act, render, waitFor } from "@testing-library/react";

import { useInfiniteScroll } from "../app/admin/components/InfiniteScroll";
import {
  clearTableCache,
  writeTableCache,
} from "../app/admin/hooks/tableQueryCache";

jest.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({ t: (key) => key }),
}));

class MockIntersectionObserver {
  static instances = [];

  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.elements = new Set();
    MockIntersectionObserver.instances.push(this);
  }

  observe(element) {
    this.elements.add(element);
  }

  unobserve(element) {
    this.elements.delete(element);
  }

  disconnect() {
    this.elements.clear();
  }

  emit(isIntersecting) {
    this.callback(
      Array.from(this.elements).map((target) => ({
        target,
        isIntersecting,
        intersectionRatio: isIntersecting ? 1 : 0,
      })),
      this,
    );
  }
}

function Probe({ load }) {
  const { sentinelRef } = useInfiniteScroll({
    load,
    queryKey: "sentinel-regression",
    cacheKey: "sentinel-regression-cache",
    pageSize: 10,
  });

  return <div ref={sentinelRef} data-testid="sentinel" />;
}

function cachedProducts(count) {
  return Array.from({ length: count }, (_, index) => ({ id: index + 1 }));
}

describe("useInfiniteScroll", () => {
  beforeEach(() => {
    clearTableCache();
    MockIntersectionObserver.instances = [];
    global.IntersectionObserver = MockIntersectionObserver;
  });

  afterEach(() => {
    delete global.IntersectionObserver;
  });

  it("loads the next page after a background refresh finishes while the sentinel is visible", async () => {
    writeTableCache("sentinel-regression-cache", {
      items: cachedProducts(10),
      totalElements: 25,
      hasMore: true,
      pageIndex: 0,
      refreshKey: "",
    });

    let resolveFirstPage;
    const load = jest.fn((page) => {
      if (page === 0) {
        return new Promise((resolve) => {
          resolveFirstPage = resolve;
        });
      }
      // Keep the follow-up page pending: the assertion is that it starts.
      return new Promise(() => {});
    });

    render(<Probe load={load} />);

    // The background revalidation of page 0 is already in flight. A visible
    // sentinel now must not lose its "load more" request.
    expect(load).toHaveBeenCalledTimes(1);
    expect(load.mock.calls[0][0]).toBe(0);

    const observer = MockIntersectionObserver.instances.find(
      (instance) => instance.elements.size > 0,
    );
    expect(observer).toBeTruthy();

    act(() => {
      observer.emit(true);
    });

    await act(async () => {
      resolveFirstPage({
        items: cachedProducts(10),
        hasMore: true,
        totalElements: 25,
      });
    });

    await waitFor(() => {
      expect(load.mock.calls.map(([page]) => page)).toContain(1);
    });
  });
});

import {
  isRecoverableLoadError,
  reloadForStaleBuild,
} from "../utils/errorRecovery";

describe("stale build recovery", () => {
  const reload = jest.fn();

  beforeEach(() => {
    reload.mockClear();
    window.sessionStorage.clear();

    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...window.location,
        reload,
      },
    });
  });

  it("recognises chunk, dynamic import, and server action failures", () => {
    expect(
      isRecoverableLoadError(
        new Error("Loading chunk app/products/page failed."),
      ),
    ).toBe(true);
    expect(
      isRecoverableLoadError({
        name: "ChunkLoadError",
        message: "",
      }),
    ).toBe(true);
    expect(
      isRecoverableLoadError(
        new TypeError(
          "Failed to fetch dynamically imported module: /_next/static/chunks/a.js",
        ),
      ),
    ).toBe(true);
    expect(
      isRecoverableLoadError(new Error("Failed to find Server Action 123")),
    ).toBe(true);
    expect(isRecoverableLoadError("Importing a module script failed.")).toBe(
      true,
    );
  });

  it("ignores ordinary render errors", () => {
    expect(isRecoverableLoadError(new Error("Cannot read properties of undefined"))).toBe(
      false,
    );
    expect(isRecoverableLoadError(null)).toBe(false);
    expect(isRecoverableLoadError(undefined)).toBe(false);
  });

  it("reloads once per guard window", () => {
    expect(reloadForStaleBuild()).toBe(true);
    expect(reloadForStaleBuild()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("keeps the manual path when session storage is blocked", () => {
    const setItem = jest
      .spyOn(window.Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("storage blocked");
      });

    expect(reloadForStaleBuild()).toBe(false);
    expect(reload).not.toHaveBeenCalled();

    setItem.mockRestore();
  });
});

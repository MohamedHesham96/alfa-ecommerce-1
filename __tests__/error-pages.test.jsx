import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({
    t: (key) => key,
    locale: "en",
  }),
}));

const reloadForStaleBuild = jest.fn();

jest.mock("../utils/errorRecovery", () => ({
  isRecoverableLoadError: (error) => Boolean(error?.recoverable),
  reloadForStaleBuild: (...args) => reloadForStaleBuild(...args),
}));

import RouteError from "../app/error";

describe("route error screen", () => {
  const reload = jest.fn();
  let consoleError;

  beforeEach(() => {
    reloadForStaleBuild.mockClear();
    reload.mockClear();

    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...window.location,
        href: "http://localhost/",
        reload,
        assign: jest.fn(),
      },
    });

    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("renders the branded recovery screen with both actions", () => {
    render(<RouteError error={new Error("boom")} />);

    const screenRoot = screen.getByTestId("route-error-screen");
    expect(screenRoot).toHaveAttribute("role", "alert");
    expect(
      screen.getByRole("heading", { name: "error_page_title" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /error_page_reload/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /error_page_back/i }),
    ).toBeInTheDocument();
  });

  it("reloads the document from the primary action", () => {
    render(<RouteError error={new Error("boom")} />);

    fireEvent.click(screen.getByRole("button", { name: /error_page_reload/i }));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("switches to update copy and self-heals stale build errors", () => {
    render(<RouteError error={{ recoverable: true }} />);

    expect(
      screen.getByRole("heading", { name: "error_page_update_title" }),
    ).toBeInTheDocument();
    expect(reloadForStaleBuild).toHaveBeenCalledTimes(1);
  });
});

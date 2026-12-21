import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, prefetch, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ src, alt }) => <img src={src} alt={alt} />,
}));

jest.mock("next/dynamic", () => () => () => null);

jest.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({
    t: (key) => key,
    locale: "ar",
    setLocale: jest.fn(),
  }),
}));

jest.mock("../context/AppConfigContext", () => ({
  useFeature: () => true,
}));

jest.mock("../context/refreshContext", () => ({
  useRefresh: () => ({ refreshKey: 0 }),
}));

jest.mock("../context/MenuOpenContext", () => ({
  useMenuOpen: () => ({ toggleMenu: jest.fn() }),
}));

jest.mock("../context/CartDrawerOpenContext", () => ({
  useCartDrawerOpen: () => ({ isCartOpen: false, setIsCartOpen: jest.fn() }),
}));

jest.mock("../utils/authRole", () => ({
  isAdminSession: () => false,
  useAuthRole: () => ({ isAdmin: false, ready: true, hasSession: false }),
}));

jest.mock("../utils/requestsUtils", () => ({
  getRequest: jest.fn(() => Promise.resolve({ data: null })),
  postRequest: jest.fn(() => Promise.resolve({})),
  deleteRequest: jest.fn(() => Promise.resolve({})),
  logoutRequest: jest.fn(() => Promise.resolve()),
}));

jest.mock("react-toastify", () => ({
  toast: { info: jest.fn(), error: jest.fn(), success: jest.fn() },
}));

jest.mock("../app/user/components/CartDrawer", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../app/components/auth/AuthModal", () => ({
  __esModule: true,
  default: () => null,
}));

import Header from "../app/user/components/Header";

describe("header layout", () => {
  it("renders the account chip, wishlist link and search directly in the dark header without the red bar", () => {
    const { container } = render(<Header />);
    const header = container.querySelector("header");

    expect(header).toBeInTheDocument();
    expect(
      Array.from(header.querySelectorAll("div")).some(
        (element) =>
          typeof element.className === "string" &&
          element.className.includes("bg-gradient-to-l") &&
          element.className.includes("from-[#b8243b]"),
      ),
    ).toBe(false);
    const accountTrigger = screen
      .getByText("login / register")
      .closest("button");
    expect(accountTrigger.closest("header")).toBe(header);
    fireEvent.click(accountTrigger);
    expect(
      screen.getByRole("menuitem", { name: /wishlist/i }).closest("header"),
    ).toBe(header);
    const searchInputs = screen.getAllByPlaceholderText("search_placeholder");
    expect(searchInputs.length).toBeGreaterThan(0);
    expect(
      searchInputs.every((input) => input.closest("header") === header),
    ).toBe(true);
  });
});

import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, prefetch, ...props }) => (
    <a href={typeof href === "string" ? href : "#"} {...props}>
      {children}
    </a>
  ),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ src, alt, priority, ...props }) => (
    <img src={src} alt={alt} {...props} />
  ),
}));

jest.mock("../utils/requestsUtils", () => ({
  logoutRequest: jest.fn(),
}));

jest.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({ t: (key) => key, locale: "en" }),
}));

jest.mock("../context/AppConfigContext", () => ({
  useAppConfig: () => false,
}));

jest.mock("../context/namePageInAdmin.jsx", () => ({
  useNamePageInAdminContext: () => ({
    selectedNamePage: "",
    setSelectedNamePage: jest.fn(),
  }),
}));

jest.mock("../app/admin/context/SystemSettingsAccessContext", () => ({
  useSystemSettingsAccess: () => ({ status: "ready", canAccess: true }),
}));

import SideMenu from "../app/admin/components/SideMenu";

describe("admin sidebar navigation", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("keeps menu destinations in the same tab and blocks link dragging", () => {
    render(<SideMenu />);

    const usersLink = screen.getByText("users").closest("a");

    expect(usersLink).toHaveAttribute("href", "/admin/UsersPage/Users");
    expect(usersLink).not.toHaveAttribute("target");
    expect(usersLink).toHaveAttribute("draggable", "false");

    // Returning false means the drag never became an HTML5 link drag, which is
    // what Chrome needs to offer its "Create split view" drop target.
    expect(fireEvent.dragStart(usersLink)).toBe(false);
  });
});

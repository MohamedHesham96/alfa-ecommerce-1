import { fireEvent, render, screen, within } from "@testing-library/react";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, prefetch, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import HeaderAccountChip from "../app/user/components/HeaderAccountChip";
import { LanguageProvider } from "../context/LanguageContext";

function renderChip(overrides = {}) {
  const onClick = jest.fn();

  render(
    <LanguageProvider>
      <HeaderAccountChip
        isAdmin={false}
        hasSession
        username="medo"
        addressLabel="البيت"
        addressMeta="القاهرة"
        addressTitle="البيت - العبور - القاهرة"
        onClick={onClick}
        {...overrides}
      />
    </LanguageProvider>,
  );

  return { onClick };
}

describe("header account chip", () => {
  it("shows the greeting, name, default address and its governorate", () => {
    const { onClick } = renderChip();

    expect(screen.getByText("مرحبا")).toBeInTheDocument();
    expect(screen.getByText("medo")).toBeInTheDocument();
    expect(screen.getByText("العنوان الافتراضي")).toBeInTheDocument();
    expect(screen.getByText("البيت · القاهرة")).toBeInTheDocument();

    const trigger = screen.getByRole("button", { name: /medo/ });
    fireEvent.click(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "الحساب الشخصي" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("keeps the plain account chip when no default address is available", () => {
    renderChip({
      addressLabel: "",
      addressMeta: "",
      addressTitle: "",
    });

    expect(screen.getByText("medo")).toBeInTheDocument();
    expect(screen.queryByText("العنوان الافتراضي")).not.toBeInTheDocument();
  });

  it("shows the sign-in label for guests without an address section", () => {
    renderChip({
      hasSession: false,
      username: null,
      addressLabel: "",
      addressMeta: "",
      addressTitle: "",
    });

    expect(
      screen.getByRole("button", { name: "تسجيل الدخول / حساب جديد" }),
    ).toBeInTheDocument();
    const label = screen.getByText("تسجيل الدخول / حساب جديد");
    expect(label).toHaveClass("whitespace-nowrap");
    expect(label).not.toHaveClass("truncate");
  });

  it("puts wishlist and returns links inside the account dropdown", () => {
    renderChip({ wishlistEnabled: true });

    expect(document.querySelector('a[href="/user/wishlist"]')).toBeNull();
    expect(document.querySelector('a[href="/user/returnorders"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /medo/ }));

    const menu = screen.getByRole("menu");
    expect(
      within(menu).getByRole("menuitem", { name: "قائمة الأمنيات" }),
    ).toHaveAttribute("href", "/user/wishlist");
    const returns = within(menu)
      .getAllByRole("menuitem")
      .find((item) => item.getAttribute("href") === "/user/returnorders");
    expect(returns).toBeTruthy();
  });

  it("shows wishlist but not returns in the guest dropdown", () => {
    renderChip({
      hasSession: false,
      username: null,
      wishlistEnabled: true,
      addressLabel: "",
      addressMeta: "",
      addressTitle: "",
    });

    fireEvent.click(
      screen.getByRole("button", { name: "تسجيل الدخول / حساب جديد" }),
    );

    const menu = screen.getByRole("menu");
    expect(menu.querySelector('a[href="/user/wishlist"]')).not.toBeNull();
    expect(menu.querySelector('a[href="/user/returnorders"]')).toBeNull();
  });

  it("shows separators and a logout action in the signed-in dropdown", () => {
    const onLogout = jest.fn();
    renderChip({ wishlistEnabled: true, onLogout });

    fireEvent.click(screen.getByRole("button", { name: /medo/ }));

    const menu = screen.getByRole("menu");
    expect(menu.querySelectorAll('[role="separator"]').length).toBeGreaterThanOrEqual(2);
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "تسجيل الخروج" }),
    );
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("does not show logout to guests", () => {
    const onLogout = jest.fn();
    renderChip({
      hasSession: false,
      username: null,
      wishlistEnabled: true,
      addressLabel: "",
      addressMeta: "",
      addressTitle: "",
      onLogout,
    });

    fireEvent.click(
      screen.getByRole("button", { name: "تسجيل الدخول / حساب جديد" }),
    );

    expect(screen.queryByRole("menuitem", { name: "تسجيل الخروج" })).not.toBeInTheDocument();
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("keeps truncation for long signed-in usernames", () => {
    renderChip({ username: "a-very-long-customer-username" });

    expect(screen.getByText("a-very-long-customer-username")).toHaveClass(
      "truncate",
    );
  });
});

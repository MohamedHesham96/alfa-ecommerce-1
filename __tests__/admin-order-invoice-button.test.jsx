import { useEffect } from "react";
import { render, screen } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, prefetch, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

jest.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({ t: (key) => key, locale: "ar" }),
}));

jest.mock("../context/AppConfigContext", () => ({
  useAppConfig: () => false,
}));

jest.mock("../utils/requestsUtils", () => ({
  postRequest: jest.fn(),
}));

import AdminOrderHeader from "../app/admin/orders/OrdersDetails/components/Header";
import {
  OrderDetailsProvider,
  useOrderDetailsContext,
} from "../context/orderDetailsContext";

const INVOICE_URL = "https://shop.example/api/public/orders/invoice?token=signed";

function ContextSeeder({ state, summary }) {
  const {
    setSelectedOrderState,
    setSelectedOrderCode,
    setSelectedOrderDate,
    setOrderSummary,
  } = useOrderDetailsContext();

  useEffect(() => {
    setSelectedOrderState(state);
    setSelectedOrderCode("ORD-2026-0042");
    setSelectedOrderDate("2026-11-25T10:00:00");
    setOrderSummary(summary);
  }, [
    state,
    summary,
    setSelectedOrderState,
    setSelectedOrderCode,
    setSelectedOrderDate,
    setOrderSummary,
  ]);

  return null;
}

function renderHeader({
  state = "DELIVERED",
  orderType = "orders",
  summary = { invoiceUrl: INVOICE_URL },
} = {}) {
  return render(
    <OrderDetailsProvider>
      <ContextSeeder state={state} summary={summary} />
      <AdminOrderHeader orderId="42" orderType={orderType} />
    </OrderDetailsProvider>,
  );
}

describe("admin order invoice download button", () => {
  it("shows the invoice download link for delivered orders", async () => {
    renderHeader();

    const link = await screen.findByRole("link", {
      name: "download_invoice",
    });
    expect(link).toHaveAttribute("href", INVOICE_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("hides the invoice link before the order is delivered", async () => {
    renderHeader({ state: "SHIPPED" });

    expect(
      await screen.findByText("ORD-2026-0042"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "download_invoice" }),
    ).not.toBeInTheDocument();
  });

  it("hides the invoice link when the API provides no invoice url", async () => {
    renderHeader({ summary: {} });

    expect(await screen.findByText("ORD-2026-0042")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "download_invoice" }),
    ).not.toBeInTheDocument();
  });

  it("does not show the admin invoice link for return orders", async () => {
    renderHeader({ orderType: "return-orders" });

    expect(await screen.findByText("ORD-2026-0042")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "download_invoice" }),
    ).not.toBeInTheDocument();
  });
});

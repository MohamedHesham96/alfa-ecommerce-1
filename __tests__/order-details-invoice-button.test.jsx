import { render, screen } from "@testing-library/react";

jest.mock("../context/LanguageContext", () => {
  const en = require("../public/locales/en.json");
  return {
    useLanguage: () => ({
      locale: "en",
      t: (key) => en[key] ?? key,
    }),
  };
});

jest.mock("../context/AppConfigContext", () => ({
  useFeature: () => true,
  useAppConfig: () => false,
}));

jest.mock("../context/idContext", () => ({
  useIdContext: () => ({ setSelectedProductId: jest.fn() }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props) => <img {...props} alt={props.alt} />,
}));

jest.mock("../app/user/orderdetails/components/ProductReturnForm", () => () => null);
jest.mock("../app/user/orderdetails/components/OrderStatusTimeline", () => () => null);
jest.mock("../app/user/components/BankTransferDetails", () => () => null);
jest.mock("../app/user/components/InstapayPaymentCard", () => () => null);
jest.mock("../utils/requestsUtils", () => ({
  getRequest: jest.fn(),
  postRequest: jest.fn(),
}));

import OrderDetails from "../app/user/orderdetails/components/OrderDetails";
import { getRequest } from "../utils/requestsUtils";

const INVOICE_URL =
  "https://api.example.com/api/public/orders/invoice?token=signed-token";

function orderResponse(overrides = {}) {
  return {
    data: {
      orderId: 42,
      code: "ORD-2026-0042",
      total: "100.00",
      state: "DELIVERED",
      createdDate: "2026-11-20T10:00:00",
      totalDiscount: "0.00",
      netTotal: "105.00",
      shippingCost: "5.00",
      paymentMethod: "CASH_ON_DELIVERY",
      fulfillmentType: "DELIVERY",
      invoiceUrl: INVOICE_URL,
      orderItemLines: [
        {
          itemLineId: 1,
          quantity: 1,
          unitPrice: 100,
          oldUnitPrice: null,
          totalPrice: 100,
          returnedQuantity: 0,
          item: {
            itemId: 9,
            nameEn: "Smartphone",
            nameAr: "هاتف ذكي",
            images: [{ imageUrl: "/items/phone.png" }],
          },
        },
      ],
      ...overrides,
    },
  };
}

describe("order details invoice button", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows a download invoice link for a delivered order", async () => {
    getRequest.mockResolvedValue(orderResponse());

    render(<OrderDetails orderId="42" />);

    const link = await screen.findByRole("link", {
      name: "Download PDF Invoice",
    });
    expect(link).toHaveAttribute("href", INVOICE_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.getAttribute("rel")).toContain("noreferrer");
  });

  it("hides the invoice link when the backend does not provide one", async () => {
    getRequest.mockResolvedValue(orderResponse({ invoiceUrl: null }));

    render(<OrderDetails orderId="42" />);

    expect(await screen.findByText("Order summary")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Download PDF Invoice" }),
    ).not.toBeInTheDocument();
  });

  it("hides the invoice link for orders that are not delivered", async () => {
    getRequest.mockResolvedValue(orderResponse({ state: "SHIPPED" }));

    render(<OrderDetails orderId="42" />);

    expect(await screen.findByText("Order summary")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Download PDF Invoice" }),
    ).not.toBeInTheDocument();
  });
});

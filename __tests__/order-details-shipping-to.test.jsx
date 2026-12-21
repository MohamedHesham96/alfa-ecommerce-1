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

let mockPickupEnabled = false;

jest.mock("../context/AppConfigContext", () => ({
  useFeature: () => true,
  useAppConfig: (key, fallback) =>
    key === "pickup.enabled" ? mockPickupEnabled : fallback,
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

function orderResponse(overrides = {}) {
  return {
    data: {
      orderId: 42,
      code: "ORD-2026-0042",
      total: "100.00",
      state: "PROCESSING",
      createdDate: "2026-11-20T10:00:00",
      totalDiscount: "0.00",
      netTotal: "105.00",
      shippingCost: "5.00",
      paymentMethod: "CASH_ON_DELIVERY",
      fulfillmentType: "DELIVERY",
      address: "12 Nile Street, Giza",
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

describe("order details shipping-to field", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPickupEnabled = false;
  });

  it("shows the delivery address for a delivery order", async () => {
    getRequest.mockResolvedValue(orderResponse());

    render(<OrderDetails orderId="42" />);

    expect(await screen.findByText("Shipping To")).toBeInTheDocument();
    expect(
      screen.getByText("12 Nile Street, Giza"),
    ).toBeInTheDocument();
  });

  it("hides the shipping-to field for pickup orders", async () => {
    getRequest.mockResolvedValue(
      orderResponse({
        fulfillmentType: "PICKUP",
        address: null,
        pickupPlaceName: "Main Store",
      }),
    );

    render(<OrderDetails orderId="42" />);

    expect(await screen.findByText("Pickup Details")).toBeInTheDocument();
    expect(screen.queryByText("Shipping To")).not.toBeInTheDocument();
  });

  it("falls back to a dash when the delivery address is missing", async () => {
    getRequest.mockResolvedValue(orderResponse({ address: null }));

    render(<OrderDetails orderId="42" />);

    expect(await screen.findByText("Shipping To")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("hides the fulfillment type when pickup is disabled", async () => {
    getRequest.mockResolvedValue(orderResponse());

    render(<OrderDetails orderId="42" />);

    expect(await screen.findByText("Shipping To")).toBeInTheDocument();
    expect(screen.queryByText("Fulfillment Type")).not.toBeInTheDocument();
  });

  it("shows the fulfillment type when pickup is enabled", async () => {
    mockPickupEnabled = true;
    getRequest.mockResolvedValue(orderResponse());

    render(<OrderDetails orderId="42" />);

    expect(await screen.findByText("Fulfillment Type")).toBeInTheDocument();
  });
});

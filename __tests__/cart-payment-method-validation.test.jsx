import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockTriggerRefresh = jest.fn();
const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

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
  useAppConfig: (key) => {
    if (key === "payments.instapay.enabled") return true;
    if (key === "payments.cashOnDelivery.enabled") return true;
    if (key === "pickup.enabled") return false;
    return false;
  },
  useFeature: () => false,
}));

jest.mock("../app/components/pwa/PwaProvider", () => ({
  usePwa: () => ({ isOnline: true }),
}));

jest.mock("../context/refreshContext", () => ({
  useRefresh: () => ({ triggerRefresh: mockTriggerRefresh, refreshKey: 0 }),
}));

jest.mock("next/link", () => {
  return function MockLink({ href, children, ...props }) {
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  };
});

jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ priority, ...props }) => <img {...props} alt={props.alt} />,
}));

jest.mock("react-toastify", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

jest.mock("react-select", () => {
  return function MockSelect({ options, value, onChange, placeholder, ...rest }) {
    return (
      <select
        aria-label="payment-method"
        aria-invalid={rest["aria-invalid"]}
        aria-describedby={rest["aria-describedby"]}
        value={value?.value ?? ""}
        onChange={(event) => {
          const option = options.find(
            (item) => item.value === event.target.value,
          );
          onChange(option || null);
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  };
});

jest.mock("../app/user/cart/components/CartTable", () => () => null);
jest.mock("../app/user/cart/components/FulfillmentOptions", () => () => null);
jest.mock("../app/user/cart/components/DeliveryAddressSelector", () => () => null);
jest.mock("../app/user/cart/components/OrderConfirmationDialog", () => {
  return function MockOrderConfirmationDialog({ open, onConfirm }) {
    if (!open) return null;
    return (
      <button type="button" onClick={onConfirm}>
        confirm-order
      </button>
    );
  };
});
jest.mock("../app/user/components/BankTransferDetails", () => () => null);
jest.mock("../lib/pwa/criticalOperation", () => ({
  beginCriticalOperation: () => () => {},
}));
jest.mock("../lib/pwa/crossTab", () => ({
  getCrossTabCoordinator: () => null,
}));
jest.mock("../lib/analytics/meta", () => ({
  getMetaBrowserIds: () => ({}),
  trackMetaInitiateCheckout: () => false,
  trackMetaPurchase: () => {},
}));
jest.mock("../utils/requestsUtils", () => ({
  getRequest: jest.fn(),
  postRequest: jest.fn(),
  deleteRequest: jest.fn(),
}));

import Cart from "../app/user/cart/components/cart";
import { getRequest, postRequest } from "../utils/requestsUtils";
import { toast } from "react-toastify";
import en from "../public/locales/en.json";

function cartResponse() {
  return {
    data: {
      itemLines: [
        {
          itemLineId: 1,
          quantity: 1,
          unitPrice: 100,
          item: {
            itemId: 9,
            nameEn: "Smartphone",
            nameAr: "هاتف ذكي",
            images: [{ imageUrl: "/items/phone.png" }],
          },
        },
      ],
      total: "100.00",
      totalDiscount: "0.00",
      shippingCost: "5.00",
      netTotal: "105.00",
      user: {
        address: "12 Nile Street",
        governorate: { governorateId: null, nameAr: "الجيزة" },
        areaId: null,
      },
    },
  };
}

describe("cart payment method validation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTriggerRefresh.mockClear();
    mockPush.mockClear();
    localStorage.setItem("id", "7");
    getRequest.mockImplementation((url) => {
      if (url === "/api/shopCarts") {
        return Promise.resolve(cartResponse());
      }
      return Promise.resolve({ data: null });
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("shows the payment method error at the field instead of a toast", async () => {
    render(<Cart setShowSignIn={jest.fn()} />);

    await screen.findByLabelText("payment-method");
    const checkoutButton = screen.getByRole("button", {
      name: en.proceedToCheckout,
    });
    fireEvent.click(checkoutButton);

    const error = await screen.findByRole("alert");
    expect(error).toHaveTextContent(en.selectPaymentMethod);
    expect(toast.error).not.toHaveBeenCalledWith(en.selectPaymentMethod);
  });

  it("clears the payment method error after selecting a payment method", async () => {
    render(<Cart setShowSignIn={jest.fn()} />);

    const select = await screen.findByLabelText("payment-method");
    const checkoutButton = screen.getByRole("button", {
      name: en.proceedToCheckout,
    });
    fireEvent.click(checkoutButton);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      en.selectPaymentMethod,
    );

    expect(select).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(select, { target: { value: "CASH_ON_DELIVERY" } });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(select).toHaveAttribute("aria-invalid", "false");
  });

  it("refreshes the persistent header cart after a successful order", async () => {
    localStorage.setItem("accessToken", "token");
    postRequest.mockResolvedValue({
      data: { orderId: 1, code: "ORD-000001" },
    });

    render(<Cart setShowSignIn={jest.fn()} />);

    const select = await screen.findByLabelText("payment-method");
    fireEvent.change(select, { target: { value: "CASH_ON_DELIVERY" } });
    fireEvent.click(
      screen.getByRole("button", { name: en.proceedToCheckout }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "confirm-order" }),
    );

    await waitFor(() => {
      expect(postRequest).toHaveBeenCalledWith(
        "/api/users/orders/place-order",
        expect.any(Object),
        "",
      );
    });
    await waitFor(() => expect(mockTriggerRefresh).toHaveBeenCalledTimes(1));
    expect(mockPush).toHaveBeenCalledWith("/user/ordershistory");
  });
});

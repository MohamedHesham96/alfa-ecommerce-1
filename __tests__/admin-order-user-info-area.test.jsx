import { render, screen } from "@testing-library/react";

let mockLocale = "ar";

jest.mock("../context/LanguageContext", () => {
  const ar = require("../public/locales/ar.json");
  const en = require("../public/locales/en.json");
  return {
    useLanguage: () => ({
      locale: mockLocale,
      t: (key) => (mockLocale === "ar" ? ar : en)[key] ?? key,
    }),
  };
});

jest.mock("../utils/requestsUtils", () => ({
  getRequest: jest.fn(),
}));

import UserInfo from "../app/admin/orders/OrdersDetails/components/User_Info";
import { getRequest } from "../utils/requestsUtils";

function orderResponse(userOverrides = {}) {
  return {
    user: {
      firstName: "Mohamed",
      lastName: "Hesham",
      username: "mohamed",
      email: "mohamed@example.com",
      phone: "01012345678",
      governorate: { nameAr: "القاهرة", nameEn: "Cairo" },
      area: { nameAr: "مدينة نصر", nameEn: "Nasr City" },
      ...userOverrides,
    },
    address: "12 Nile Street, Cairo",
    fulfillmentType: "DELIVERY",
  };
}

describe("admin order customer details area", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocale = "ar";
  });

  it("shows the customer area beneath the governorate when present", async () => {
    getRequest.mockResolvedValue({ data: orderResponse() });

    render(<UserInfo orderId="9" orderType="orders" />);

    expect(await screen.findByText("مدينة نصر")).toBeInTheDocument();
    expect(screen.getByText("المنطقة")).toBeInTheDocument();
    const governorate = screen.getByText("القاهرة");
    const area = screen.getByText("مدينة نصر");
    expect(
      governorate.compareDocumentPosition(area) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(getRequest).toHaveBeenCalledWith("/api/admin/orders/9");
  });

  it("hides the area row when the customer has no area", async () => {
    getRequest.mockResolvedValue({ data: orderResponse({ area: null }) });

    render(<UserInfo orderId="9" orderType="orders" />);

    expect(await screen.findByText("القاهرة")).toBeInTheDocument();
    expect(screen.queryByText("المنطقة")).not.toBeInTheDocument();
    expect(screen.queryByText("مدينة نصر")).not.toBeInTheDocument();
  });

  it("uses the English area name in the English locale", async () => {
    mockLocale = "en";
    getRequest.mockResolvedValue({ data: orderResponse() });

    render(<UserInfo orderId="9" orderType="orders" />);

    expect(await screen.findByText("Nasr City")).toBeInTheDocument();
    expect(screen.getByText("Area")).toBeInTheDocument();
    expect(screen.getByText("Cairo")).toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";

import CartDrawer from "../app/user/components/CartDrawer";
import CartTable from "../app/user/cart/components/CartTable";

jest.mock("../context/LanguageContext", () => {
  const en = require("../public/locales/en.json");
  return {
    useLanguage: () => ({
      locale: "en",
      t: (key) => en[key] ?? key,
    }),
  };
});

jest.mock("../app/components/pwa/PwaProvider", () => ({
  usePwa: () => ({ isOnline: true }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ priority, ...props }) => <img {...props} alt={props.alt} />,
}));

const guestProduct = {
  itemId: 82,
  nameAr: "منتج تجريبي",
  nameEn: "Test Product",
  price: 300,
  oldPrice: 400,
  images: [{ imageUrl: "/items/item-images/test.jpg" }],
  quantity: 1,
};

describe("cart rendering during auth transition", () => {
  beforeEach(() => {
    localStorage.setItem("id", "999");
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("renders a guest-shaped item in CartDrawer after the session id is set", () => {
    render(<CartDrawer isOpen items={[guestProduct]} itemNum={1} />);

    expect(screen.getByText("Test Product")).toBeInTheDocument();
  });

  it("renders a server-shaped cart line in CartDrawer", () => {
    render(
      <CartDrawer
        isOpen
        items={[{ ...guestProduct, item: guestProduct, itemLineId: 7 }]}
        itemNum={1}
      />,
    );

    expect(screen.getByText("Test Product")).toBeInTheDocument();
  });

  it("renders a guest-shaped item in CartTable after the session id is set", () => {
    render(<CartTable items={[guestProduct]} loading={false} />);

    expect(screen.getAllByText("Test Product").length).toBeGreaterThan(0);
  });

  it("hides shipping cost in the cart drawer and labels the total", () => {
    const en = require("../public/locales/en.json");
    render(
      <CartDrawer
        isOpen
        items={[guestProduct]}
        itemNum={1}
        netTotal={2150}
        shippingCost={500}
      />,
    );

    expect(screen.queryByText(en.shippingCost)).not.toBeInTheDocument();
    expect(screen.getByText(en.Total)).toBeInTheDocument();
    expect(screen.queryByText(en.subtotal)).not.toBeInTheDocument();
    expect(screen.queryByText(en.totalDiscount)).not.toBeInTheDocument();
  });

  it("shows total discount in the cart drawer footer when present", () => {
    const en = require("../public/locales/en.json");
    render(
      <CartDrawer
        isOpen
        items={[guestProduct]}
        itemNum={1}
        netTotal={1750}
        totalDiscount={250}
      />,
    );

    expect(screen.getByText(en.totalDiscount)).toBeInTheDocument();
    expect(screen.getByText(/250/)).toBeInTheDocument();
  });

  it("shows the discounted old price struck through in the cart drawer", () => {
    const { container } = render(
      <CartDrawer
        isOpen
        items={[guestProduct]}
        itemNum={1}
        netTotal={300}
      />,
    );

    const struck = container.querySelector(".line-through");
    expect(struck).not.toBeNull();
    expect(struck).toHaveTextContent("400");
  });

  it("does not show a struck-through price when the product has no discount", () => {
    const { container } = render(
      <CartDrawer
        isOpen
        items={[{ ...guestProduct, oldPrice: 300 }]}
        itemNum={1}
        netTotal={300}
      />,
    );

    expect(container.querySelector(".line-through")).toBeNull();
  });
});

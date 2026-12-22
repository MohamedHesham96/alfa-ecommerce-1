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
});

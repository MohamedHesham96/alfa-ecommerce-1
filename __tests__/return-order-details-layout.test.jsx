import { render, screen } from "@testing-library/react";

jest.mock("../app/admin/orders/OrdersDetails/components/Header", () => ({
  __esModule: true,
  default: ({ orderType }) => (
    <div data-testid="details-header" data-order-type={orderType} />
  ),
}));

jest.mock("../app/admin/orders/OrdersDetails/components/Order_Items", () => ({
  __esModule: true,
  default: ({ orderType }) => (
    <div data-testid="order-items" data-order-type={orderType} />
  ),
}));

jest.mock("../app/admin/orders/OrdersDetails/components/User_Info", () => ({
  __esModule: true,
  default: ({ orderType }) => (
    <div data-testid="user-info" data-order-type={orderType} />
  ),
}));

jest.mock("../app/admin/orders/OrdersDetails/components/UpdateStatus", () => ({
  __esModule: true,
  default: () => <div data-testid="update-status" />,
}));

import ReturnOrderDetailsPage from "../app/admin/returnorderdetails/[id]/page";

describe("return order details layout", () => {
  it("uses the shared header progress and does not render the duplicate update status card", async () => {
    const ui = await ReturnOrderDetailsPage({
      params: Promise.resolve({ id: "7" }),
    });
    render(ui);

    expect(screen.getByTestId("details-header")).toHaveAttribute(
      "data-order-type",
      "return-orders",
    );
    expect(screen.getByTestId("order-items")).toHaveAttribute(
      "data-order-type",
      "return-orders",
    );
    expect(screen.getByTestId("user-info")).toHaveAttribute(
      "data-order-type",
      "return-orders",
    );
    expect(screen.queryByTestId("update-status")).not.toBeInTheDocument();
  });
});

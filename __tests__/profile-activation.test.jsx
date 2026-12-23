import { fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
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
  useLanguage: () => ({
    locale: "en",
    setLocale: jest.fn(),
    t: (key) => key,
  }),
}));

jest.mock("../context/AppConfigContext", () => ({
  useFeature: () => false,
}));

jest.mock("../utils/requestsUtils", () => ({
  getRequest: jest.fn(),
  putRequest: jest.fn(),
  logoutRequest: jest.fn(),
}));

jest.mock("react-toastify", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

import Profile from "../app/user/profile/components/Profile";
import { getRequest } from "../utils/requestsUtils";
import { toast } from "react-toastify";

const baseUser = {
  userId: 1,
  firstName: "Sara",
  lastName: "Ali",
  username: "sara",
  email: "sara@example.com",
  phone: "01000000000",
  address: "Cairo",
  governorate: { governorateId: 1, nameAr: "القاهرة", nameEn: "Cairo" },
  areaId: null,
  active: false,
};

function mockProfileApi(user = baseUser) {
  getRequest.mockImplementation((endpoint) => {
    if (endpoint === "/api/users") {
      return Promise.resolve({ data: user });
    }
    if (endpoint === "/api/public/governorates") {
      return Promise.resolve({
        data: [{ governorateId: 1, nameAr: "القاهرة", nameEn: "Cairo" }],
      });
    }
    if (endpoint.startsWith("/api/auth/active-email/")) {
      return Promise.resolve({
        success: true,
        message: "activation sent",
      });
    }
    return Promise.resolve({ data: [] });
  });
}

describe("profile account activation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("lang", "en");
  });

  it("shows the inactive status and sends the activation email to the customer email", async () => {
    mockProfileApi({ ...baseUser, active: false });

    render(<Profile />);

    expect(await screen.findByText("accountInactive")).toBeInTheDocument();
    const button = screen.getByRole("button", {
      name: /sendActivationEmail/,
    });
    fireEvent.click(button);

    await waitFor(() => {
      expect(getRequest).toHaveBeenCalledWith(
        "/api/auth/active-email/sara%40example.com",
      );
    });
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("activation sent");
    });
  });

  it("shows the active status without the activation email action", async () => {
    mockProfileApi({ ...baseUser, active: true });

    render(<Profile />);

    expect(await screen.findByText("accountActive")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /sendActivationEmail/ }),
    ).not.toBeInTheDocument();
  });
});

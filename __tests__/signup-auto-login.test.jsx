import React from "react";
import axios from "axios";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import SignUpForm from "../app/components/SignUp_Form";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockRefresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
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
  useFeature: () => true,
}));

jest.mock("../utils/requestsUtils", () => ({
  postRequest: jest.fn(),
}));

jest.mock("../utils/connectivityStore", () => ({
  reportApiFailure: jest.fn(),
}));

jest.mock("../utils/languageUtils", () => ({
  resolveLanguage: jest.fn(() => "en"),
}));

jest.mock("../lib/pwa/client", () => ({
  clearUserScopedCaches: jest.fn(() => Promise.resolve()),
}));

jest.mock("react-toastify", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("axios", () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

const { toast } = require("react-toastify");

const loginResponse = {
  data: {
    accessToken: "access-token",
    refreshToken: "refresh-token",
    userDetails: {
      userId: 12,
      firstName: "Sara",
      lastName: "Ali",
      username: "sara_ali",
      email: "sara@example.com",
      phone: "01012345678",
      address: "Cairo",
      language: "en",
      role: "USER",
      systemSettingsAccess: false,
      governorate: { governorateId: 3 },
      active: false,
    },
  },
};

function mockAuthApi() {
  axios.post.mockImplementation((url) => {
    if (url.endsWith("/api/auth/signup")) {
      return Promise.resolve({
        data: { success: true, message: "Account created" },
      });
    }
    if (url.endsWith("/api/auth/login")) {
      return Promise.resolve(loginResponse);
    }
    return Promise.reject(new Error(`Unexpected POST ${url}`));
  });
}

async function fillAndSubmitSignup() {
  const user = userEvent.setup();

  await user.type(screen.getByLabelText("firstName"), "Sara");
  await user.type(screen.getByLabelText("lastName"), "Ali");
  await user.type(screen.getByLabelText("username"), "sara_ali");
  await user.type(screen.getByLabelText("phoneNumber"), "01012345678");
  await user.type(screen.getByLabelText("email"), "sara@example.com");
  await user.type(screen.getByLabelText("password"), "Password123!");
  await user.type(screen.getByLabelText("confirmPassword"), "Password123!");
  await user.click(screen.getByRole("button", { name: "create_account" }));

  return user;
}

describe("SignUp automatic login and activation toast", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    window.history.replaceState({}, "", "/signup");
    mockAuthApi();
  });

  it("logs in after signup, shows the 10-second activation toast, and goes home", async () => {
    render(<SignUpForm popUp={false} />);

    await fillAndSubmitSignup();

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/login`,
        { username: "sara_ali", password: "Password123!" },
        {},
      );
    });

    expect(localStorage.getItem("accessToken")).toBe("access-token");
    expect(localStorage.getItem("refreshToken")).toBe("refresh-token");
    expect(localStorage.getItem("id")).toBe("12");
    expect(localStorage.getItem("firstName")).toBe("Sara");
    expect(localStorage.getItem("lastName")).toBe("Ali");
    expect(localStorage.getItem("username")).toBe("sara_ali");
    expect(localStorage.getItem("email")).toBe("sara@example.com");
    expect(localStorage.getItem("phone")).toBe("01012345678");
    expect(localStorage.getItem("address")).toBe("Cairo");
    expect(localStorage.getItem("lang")).toBe("en");
    expect(localStorage.getItem("role")).toBe("USER");
    expect(localStorage.getItem("systemSettingsAccess")).toBe("false");
    expect(localStorage.getItem("governorateId")).toBe("3");
    expect(toast.success).toHaveBeenCalledWith("signupActivationEmailSent", {
      autoClose: 10000,
    });
    expect(mockReplace).toHaveBeenCalledWith("/");
  });

  it("returns to the safe requested page after full-page signup", async () => {
    window.history.replaceState(
      {},
      "",
      "/signup?returnUrl=%2Fuser%2Forderdetails%2F7",
    );
    render(<SignUpForm popUp={false} />);

    await fillAndSubmitSignup();

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/user/orderdetails/7"),
    );
  });

  it("shows the backend message and does not log in when signup is rejected", async () => {
    axios.post.mockImplementation((url) => {
      if (url.endsWith("/api/auth/signup")) {
        return Promise.resolve({
          data: { success: false, message: "Username already exists" },
        });
      }
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });
    render(<SignUpForm popUp={false} />);

    await fillAndSubmitSignup();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Username already exists"),
    );
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("falls back to sign-in with the activation toast if auto-login fails after signup", async () => {
    axios.post.mockImplementation((url) => {
      if (url.endsWith("/api/auth/signup")) {
        return Promise.resolve({ data: { success: true } });
      }
      if (url.endsWith("/api/auth/login")) {
        return Promise.reject(new Error("login unavailable"));
      }
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });
    render(<SignUpForm popUp={false} />);

    await fillAndSubmitSignup();

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("signupActivationEmailSent", {
        autoClose: 10000,
      }),
    );
    expect(mockReplace).toHaveBeenCalledWith("/signin");
  });

  it("switches the popup to sign-in when auto-login fails after signup", async () => {
    const setShowSignIn = jest.fn();
    const setShowSignUp = jest.fn();
    const setOpenForm = jest.fn();
    axios.post.mockImplementation((url) => {
      if (url.endsWith("/api/auth/signup")) {
        return Promise.resolve({ data: { success: true } });
      }
      if (url.endsWith("/api/auth/login")) {
        return Promise.reject(new Error("login unavailable"));
      }
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });

    render(
      <SignUpForm
        popUp
        setShowSignIn={setShowSignIn}
        setShowSignUp={setShowSignUp}
        setOpenForm={setOpenForm}
      />,
    );

    await fillAndSubmitSignup();

    await waitFor(() => expect(setShowSignIn).toHaveBeenCalledWith(true));
    expect(setShowSignUp).toHaveBeenCalledWith(false);
    expect(toast.success).toHaveBeenCalledWith("signupActivationEmailSent", {
      autoClose: 10000,
    });
  });

  it("closes the popup if it cannot switch to sign-in after auto-login fails", async () => {
    const setOpenForm = jest.fn();
    axios.post.mockImplementation((url) => {
      if (url.endsWith("/api/auth/signup")) {
        return Promise.resolve({ data: { success: true } });
      }
      if (url.endsWith("/api/auth/login")) {
        return Promise.reject(new Error("login unavailable"));
      }
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });

    render(<SignUpForm popUp setOpenForm={setOpenForm} />);

    await fillAndSubmitSignup();

    await waitFor(() => expect(setOpenForm).toHaveBeenCalledWith(false));
  });

  it("closes the popup and shows the same toast for modal signup", async () => {
    const setOpenForm = jest.fn();

    render(<SignUpForm popUp setOpenForm={setOpenForm} />);

    await fillAndSubmitSignup();

    await waitFor(() => {
      expect(setOpenForm).toHaveBeenCalledWith(false);
    });
    expect(mockRefresh).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("signupActivationEmailSent", {
      autoClose: 10000,
    });
  });
});

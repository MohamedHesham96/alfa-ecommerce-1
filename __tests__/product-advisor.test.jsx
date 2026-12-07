import { fireEvent, render, screen, waitFor } from "@testing-library/react";

let mockFeatureEnabled = true;

jest.mock("../context/AppConfigContext", () => ({
  useFeature: () => mockFeatureEnabled,
}));

jest.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({
    locale: "ar",
    t: (key) => key,
  }),
}));

jest.mock("../utils/requestsUtils", () => ({
  getRequest: jest.fn(),
  postRequest: jest.fn(),
}));

import ProductAdvisor from "../app/components/ProductAdvisor";
import { getRequest, postRequest } from "../utils/requestsUtils";

const OPTIONS = {
  data: {
    enabled: true,
    usages: [
      {
        code: "SATELLITE_RECEIVER",
        labelEn: "Satellite TV receiver",
        labelAr: "ريسيفر قنوات فضائية",
      },
    ],
    budgets: [
      {
        code: "UP_TO_3000",
        labelEn: "Up to 3,000 EGP",
        labelAr: "لحد ٣,٠٠٠ جنيه",
      },
    ],
  },
};

describe("ProductAdvisor", () => {
  beforeEach(() => {
    mockFeatureEnabled = true;
    getRequest.mockReset();
    postRequest.mockReset();
    getRequest.mockResolvedValue(OPTIONS);
  });

  it("renders nothing while the feature is disabled", () => {
    mockFeatureEnabled = false;
    const { container } = render(<ProductAdvisor onRecommend={jest.fn()} />);
    expect(container).toBeEmptyDOMElement();
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("hides the card if the backend reports the feature as disabled", async () => {
    getRequest.mockRejectedValue({ response: { status: 400 } });
    const { container } = render(<ProductAdvisor onRecommend={jest.fn()} />);

    await waitFor(() => {
      expect(container).toBeEmptyDOMElement();
    });
  });

  it("validates both selects before calling the recommendation API", async () => {
    render(<ProductAdvisor onRecommend={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("ريسيفر قنوات فضائية")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "product_advisor_submit" }),
    );

    expect(
      screen.getByText("product_advisor_required_usage"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("product_advisor_required_budget"),
    ).toBeInTheDocument();
    expect(postRequest).not.toHaveBeenCalled();
  });

  it("can hand the selection to a caller without calling the API", async () => {
    const onSelection = jest.fn();
    const onRecommend = jest.fn();

    render(
      <ProductAdvisor
        onSelection={onSelection}
        onRecommend={onRecommend}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("ريسيفر قنوات فضائية")).toBeInTheDocument();
    });

    fireEvent.change(
      screen.getByLabelText("product_advisor_usage_label"),
      { target: { value: "SATELLITE_RECEIVER" } },
    );
    fireEvent.change(
      screen.getByLabelText("product_advisor_budget_label"),
      { target: { value: "UP_TO_3000" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "product_advisor_submit" }),
    );

    expect(onSelection).toHaveBeenCalledWith(
      expect.objectContaining({
        usage: "SATELLITE_RECEIVER",
        budget: "UP_TO_3000",
        usageLabel: "ريسيفر قنوات فضائية",
        budgetLabel: "لحد ٣,٠٠٠ جنيه",
      }),
    );
    expect(onRecommend).not.toHaveBeenCalled();
    expect(postRequest).not.toHaveBeenCalled();
  });

  it("auto-submits preselected values once", async () => {
    const onRecommend = jest.fn();
    postRequest.mockResolvedValue({
      data: {
        usage: "SATELLITE_RECEIVER",
        usageLabelEn: "Satellite TV receiver",
        usageLabelAr: "ريسيفر قنوات فضائية",
        budget: "UP_TO_3000",
        budgetLabelEn: "Up to 3,000 EGP",
        budgetLabelAr: "لحد ٣,٠٠٠ جنيه",
        items: [],
      },
    });

    render(
      <ProductAdvisor
        initialUsage="SATELLITE_RECEIVER"
        initialBudget="UP_TO_3000"
        autoSubmit
        onRecommend={onRecommend}
      />,
    );

    await waitFor(() => {
      expect(onRecommend).toHaveBeenCalledTimes(1);
    });
    expect(postRequest).toHaveBeenCalledWith(
      "/api/public/product-advisor/recommend",
      { usage: "SATELLITE_RECEIVER", budget: "UP_TO_3000" },
      "",
      false,
      { suppressErrorToast: true },
    );
  });

  it("submits the selected codes and forwards the recommendations", async () => {
    const onRecommend = jest.fn();
    postRequest.mockResolvedValue({
      data: {
        usage: "SATELLITE_RECEIVER",
        usageLabelEn: "Satellite TV receiver",
        usageLabelAr: "ريسيفر قنوات فضائية",
        budget: "UP_TO_3000",
        budgetLabelEn: "Up to 3,000 EGP",
        budgetLabelAr: "لحد ٣,٠٠٠ جنيه",
        items: [{ itemId: 7, nameEn: "Receiver" }],
      },
    });

    render(<ProductAdvisor onRecommend={onRecommend} />);

    await waitFor(() => {
      expect(getRequest).toHaveBeenCalledWith(
        "/api/public/product-advisor/options",
        { suppressErrorToast: true },
      );
    });

    fireEvent.change(
      screen.getByLabelText("product_advisor_usage_label"),
      { target: { value: "SATELLITE_RECEIVER" } },
    );
    fireEvent.change(
      screen.getByLabelText("product_advisor_budget_label"),
      { target: { value: "UP_TO_3000" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "product_advisor_submit" }),
    );

    await waitFor(() => {
      expect(onRecommend).toHaveBeenCalledWith(
        expect.objectContaining({
          usage: "SATELLITE_RECEIVER",
          budget: "UP_TO_3000",
          usageLabel: "ريسيفر قنوات فضائية",
          budgetLabel: "لحد ٣,٠٠٠ جنيه",
          items: [{ itemId: 7, nameEn: "Receiver" }],
        }),
      );
    });

    expect(postRequest).toHaveBeenCalledWith(
      "/api/public/product-advisor/recommend",
      { usage: "SATELLITE_RECEIVER", budget: "UP_TO_3000" },
      "",
      false,
      { suppressErrorToast: true },
    );
  });
});

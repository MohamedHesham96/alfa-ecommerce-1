import { fireEvent, render, screen, within } from "@testing-library/react";

jest.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({ t: (key) => key, locale: "en" }),
}));

jest.mock("../context/AppConfigContext", () => ({
  useFeature: () => false,
}));

jest.mock("../context/refreshContext", () => ({
  useRefresh: () => ({ triggerRefresh: jest.fn() }),
}));

jest.mock("../context/idContext", () => ({
  useIdContext: () => ({
    selectedProductId: null,
    setSelectedProductId: jest.fn(),
  }),
}));

jest.mock("../utils/functions.jsx", () => ({
  getCategories: jest.fn(() => new Promise(() => {})),
  getProductDetails: jest.fn(),
  getThumbnailUrl: jest.fn((url) => url),
}));

jest.mock("../utils/requestsUtils.js", () => ({
  deleteRequest: jest.fn(),
  postRequest: jest.fn(),
  putRequest: jest.fn(),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props) => <img {...props} alt={props.alt ?? ""} />,
}));

jest.mock("react-toastify", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

jest.mock("react-select", () => ({
  __esModule: true,
  default: () => null,
}));

import FormProduct from "../app/admin/Products/components/ProductForm";

function renderForm() {
  return render(
    <FormProduct
      isFormOpen
      setIsFormOpen={jest.fn()}
      isEditMode={false}
      setIsEditMode={jest.fn()}
    />,
  );
}

describe("product description editor popup", () => {
  it("opens a large editor for the EN description and saves into the original field", () => {
    renderForm();

    const original = document.getElementById("product-description-en");
    fireEvent.change(original, { target: { value: "Initial text" } });

    const expandEnButton = screen.getByRole("button", {
      name: "expand_description [EN]",
    });
    expect(expandEnButton).toHaveTextContent("");
    fireEvent.click(expandEnButton);
    const dialog = screen.getByRole("dialog");
    const editor = within(dialog).getByLabelText("description [EN]");
    expect(editor).toHaveValue("Initial text");

    fireEvent.change(editor, { target: { value: "Expanded long text" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "save" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.getElementById("product-description-en")).toHaveValue(
      "Expanded long text",
    );
  });

  it("discards edits when the AR editor is cancelled", () => {
    renderForm();

    fireEvent.click(
      screen.getByRole("button", { name: "expand_description [AR]" }),
    );
    const dialog = screen.getByRole("dialog");
    const editor = within(dialog).getByLabelText("description [AR]");
    expect(editor).toHaveAttribute("dir", "rtl");

    fireEvent.change(editor, { target: { value: "نص مؤقت" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.getElementById("product-description-ar")).toHaveValue("");
  });
});

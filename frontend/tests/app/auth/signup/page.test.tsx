import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignUpPage from "@/app/auth/signup/page";
import { registerUser } from "@/services/auth-service";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

jest.mock("@/services/auth-service", () => ({
  registerUser: jest.fn(),
}));

const mockedRegisterUser = registerUser as jest.Mock;

async function fillAndSubmitForm(
  user: ReturnType<typeof userEvent.setup>,
  overrides: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }> = {}
) {
  const values = {
    firstName: "John",
    lastName: "Doe",
    email: "john@example.com",
    password: "plainPassword123",
    confirmPassword: "plainPassword123",
    ...overrides,
  };

  await user.type(screen.getByLabelText("First name"), values.firstName);
  await user.type(screen.getByLabelText("Last name"), values.lastName);
  await user.type(screen.getByLabelText("Email"), values.email);
  await user.type(screen.getByLabelText("Password"), values.password);
  await user.type(
    screen.getByLabelText("Confirm password"),
    values.confirmPassword
  );
  await user.click(screen.getByRole("button", { name: /create account/i }));

  return values;
}

describe("SignUpPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("submits the form to registerUser and redirects to the thank-you page on success", async () => {
    mockedRegisterUser.mockResolvedValueOnce({
      ok: true,
      data: {
        id: 1,
        firstName: "John",
        lastName: "Doe",
        email: "john@example.com",
        preferredTimeZone: null,
      },
    });

    const user = userEvent.setup();
    render(<SignUpPage />);

    const values = await fillAndSubmitForm(user);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/auth/thank-you"));

    expect(mockedRegisterUser).toHaveBeenCalledWith({
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      password: values.password,
    });
  });

  it("displays a backend field error (e.g. duplicate email) without redirecting", async () => {
    mockedRegisterUser.mockResolvedValueOnce({
      ok: false,
      errors: { email: "Email is already registered" },
    });

    const user = userEvent.setup();
    render(<SignUpPage />);

    await fillAndSubmitForm(user);

    expect(
      await screen.findByText("Email is already registered")
    ).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("displays a generic error banner when the backend call fails without a field error", async () => {
    mockedRegisterUser.mockResolvedValueOnce({
      ok: false,
      errors: { form: "Unable to reach the server. Please try again." },
    });

    const user = userEvent.setup();
    render(<SignUpPage />);

    await fillAndSubmitForm(user);

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Unable to reach the server. Please try again.");
    expect(push).not.toHaveBeenCalled();
  });

  it("does not call registerUser when client-side validation fails", async () => {
    const user = userEvent.setup();
    render(<SignUpPage />);

    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByText("First name is required")).toBeInTheDocument();
    expect(mockedRegisterUser).not.toHaveBeenCalled();
  });
});

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "@/app/auth/login/page";
import { loginUser } from "@/services/auth-service";
import { useAuthStore } from "@/store/auth-store";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

jest.mock("@/services/auth-service", () => ({
  loginUser: jest.fn(),
}));

const mockedLoginUser = loginUser as jest.Mock;

async function fillAndSubmitForm(
  user: ReturnType<typeof userEvent.setup>,
  overrides: Partial<{ email: string; password: string }> = {}
) {
  const values = {
    email: "john@example.com",
    password: "plainPassword123",
    ...overrides,
  };

  await user.type(screen.getByLabelText("Email"), values.email);
  await user.type(screen.getByLabelText("Password"), values.password);
  await user.click(screen.getByRole("button", { name: /sign in/i }));

  return values;
}

describe("LoginPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ user: null });
  });

  it("logs in, stores the user, and redirects to the dashboard on success", async () => {
    const responseData = {
      user: {
        id: 1,
        firstName: "John",
        lastName: "Doe",
        email: "john@example.com",
        preferredTimeZone: null,
      },
    };
    mockedLoginUser.mockResolvedValueOnce({ ok: true, data: responseData });

    const user = userEvent.setup();
    render(<LoginPage />);

    const values = await fillAndSubmitForm(user);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));

    expect(mockedLoginUser).toHaveBeenCalledWith({
      email: values.email,
      password: values.password,
    });
    expect(useAuthStore.getState().user).toEqual(responseData.user);
  });

  it("shows the backend error and does not redirect when credentials are invalid", async () => {
    mockedLoginUser.mockResolvedValueOnce({
      ok: false,
      errors: { form: "Invalid email or password" },
    });

    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmitForm(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password"
    );
    expect(push).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("does not call loginUser when client-side validation fails", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(mockedLoginUser).not.toHaveBeenCalled();
  });
});

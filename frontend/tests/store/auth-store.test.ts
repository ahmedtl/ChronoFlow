import { useAuthStore } from "@/store/auth-store";

const user = {
  id: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  preferredTimeZone: null,
};

describe("useAuthStore", () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null });
    window.localStorage.clear();
  });

  it("has no user by default", () => {
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("stores the user on login", () => {
    useAuthStore.getState().login(user);

    expect(useAuthStore.getState().user).toEqual(user);
  });

  it("persists the user to localStorage on login", () => {
    useAuthStore.getState().login(user);

    const persisted = JSON.parse(window.localStorage.getItem("chronoflow-auth") ?? "{}");
    expect(persisted.state.user).toEqual(user);
  });

  it("clears the user on logout", () => {
    useAuthStore.getState().login(user);
    useAuthStore.getState().logout();

    expect(useAuthStore.getState().user).toBeNull();
  });
});

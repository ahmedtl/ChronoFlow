import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChatModal } from "@/components/projects/chat-modal";
import { useProjectChat } from "@/hooks/use-project-chat";
import { useAuthStore } from "@/store/auth-store";
import type { ChatMessage } from "@/types/chat";
import type { Project } from "@/types/project";

jest.mock("@/hooks/use-project-chat");

const mockedUseProjectChat = useProjectChat as jest.MockedFunction<
  typeof useProjectChat
>;

const project: Project = {
  id: 1,
  name: "University",
  parentProjectId: null,
  members: [
    {
      userId: 1,
      firstName: "John",
      lastName: "Doe",
      email: "john@example.com",
      role: "OWNER",
    },
    {
      userId: 2,
      firstName: "Jane",
      lastName: "Roe",
      email: "jane@example.com",
      role: "MEMBER",
    },
  ],
};

function message(
  id: number,
  senderId: number,
  text: string,
  createdAt: string
): ChatMessage {
  const sender = project.members.find((m) => m.userId === senderId)!;
  return {
    id,
    message: text,
    projectId: 1,
    senderId,
    senderFirstName: sender.firstName,
    senderLastName: sender.lastName,
    createdAt,
  };
}

function chatState(overrides: Partial<ReturnType<typeof useProjectChat>> = {}) {
  return {
    messages: [] as ChatMessage[],
    isLoading: false,
    hasMore: false,
    isLoadingOlder: false,
    isConnected: true,
    error: null,
    send: jest.fn(),
    loadOlder: jest.fn(),
    ...overrides,
  };
}

function renderModal(state = chatState()) {
  mockedUseProjectChat.mockReturnValue(state);
  render(<ChatModal project={project} open onOpenChange={jest.fn()} />);
  return state;
}

// jsdom has no layout, so scroll geometry must be simulated. By default the
// message history overflows its container (a scrollbar exists).
let scrollHeight = 1000;
let clientHeight = 400;

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
    configurable: true,
    get: () => scrollHeight,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => clientHeight,
  });
});

afterAll(() => {
  delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
});

describe("ChatModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    scrollHeight = 1000;
    clientHeight = 400;
    useAuthStore.setState({
      user: {
        id: 1,
        firstName: "John",
        lastName: "Doe",
        email: "john@example.com",
        preferredTimeZone: "Europe/Berlin",
      },
    });
  });

  it("shows an empty state when there are no messages", () => {
    renderModal();

    expect(
      screen.getByText("No messages yet. Start the conversation.")
    ).toBeInTheDocument();
  });

  it("renders messages with sender names, using 'You' for own messages", () => {
    renderModal(
      chatState({
        messages: [
          message(1, 2, "Hi John!", "2026-07-06T10:00:00Z"),
          message(2, 1, "Hi Jane!", "2026-07-06T10:10:00Z"),
        ],
      })
    );

    expect(screen.getByText("Jane Roe")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByText("Hi John!")).toBeInTheDocument();
    expect(screen.getByText("Hi Jane!")).toBeInTheDocument();
  });

  it("shows timestamps in the user's preferred time zone", () => {
    renderModal(
      chatState({
        // 10:00 UTC is 12:00 in Europe/Berlin during summer
        messages: [message(1, 2, "Hello", "2026-07-06T10:00:00Z")],
      })
    );

    expect(screen.getByText("12:00")).toBeInTheDocument();
  });

  it("groups messages by day with a separator per day", () => {
    renderModal(
      chatState({
        messages: [
          message(1, 2, "yesterday", "2026-07-05T10:00:00Z"),
          message(2, 2, "today", "2026-07-06T10:00:00Z"),
        ],
      })
    );

    expect(screen.getByText("Sunday, July 5")).toBeInTheDocument();
    expect(screen.getByText("Monday, July 6")).toBeInTheDocument();
  });

  it("sends the trimmed draft and clears the input", async () => {
    const user = userEvent.setup();
    const state = renderModal();

    const input = screen.getByLabelText("Message");
    await user.type(input, "  Hello team  ");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(state.send).toHaveBeenCalledWith("Hello team");
    expect(input).toHaveValue("");
  });

  it("does not send while the connection is not established", async () => {
    const user = userEvent.setup();
    const state = renderModal(chatState({ isConnected: false }));

    await user.type(screen.getByLabelText("Message"), "Hello");

    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(state.send).not.toHaveBeenCalled();
  });

  it("loads older messages when scrolled to the top", () => {
    const state = renderModal(
      chatState({
        messages: [message(1, 2, "Hello", "2026-07-06T10:00:00Z")],
        hasMore: true,
      })
    );
    expect(state.loadOlder).not.toHaveBeenCalled();

    fireEvent.scroll(screen.getByRole("log"), { target: { scrollTop: 0 } });

    expect(state.loadOlder).toHaveBeenCalledTimes(1);
  });

  it("loads older messages automatically while the history does not fill the container", () => {
    // shorter than the container: no scrollbar, so scrolling can never trigger
    scrollHeight = 300;

    const state = renderModal(
      chatState({
        messages: [message(1, 2, "Hello", "2026-07-06T10:00:00Z")],
        hasMore: true,
      })
    );

    expect(state.loadOlder).toHaveBeenCalled();
  });

  it("does not load older messages when there is no more history", () => {
    const state = renderModal(
      chatState({
        messages: [message(1, 2, "Hello", "2026-07-06T10:00:00Z")],
        hasMore: false,
      })
    );

    fireEvent.scroll(screen.getByRole("log"), { target: { scrollTop: 0 } });

    expect(state.loadOlder).not.toHaveBeenCalled();
  });

  it("shows the error when loading fails", () => {
    renderModal(chatState({ error: "You do not have access to this project" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "You do not have access to this project"
    );
  });
});

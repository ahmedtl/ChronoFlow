export interface ChatMessage {
  id: number;
  message: string;
  projectId: number;
  senderId: number;
  senderFirstName: string;
  senderLastName: string;
  createdAt: string;
}

/** Page size used by the backend for chat history pagination. */
export const CHAT_PAGE_SIZE = 10;

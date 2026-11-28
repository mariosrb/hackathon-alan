// Chat with Mo: the backend answers with Claude and the person's live data (backend/glyco/routes/chat.py).
import { enc, http } from './client';
import type { ChatMsg } from '../store';

export type ChatReply = { reply: string; bubbles?: string[]; tools_used?: string[] };

export const chat = {
  // whole conversation, oldest first, last message from « me »; firstName lets Mo greet the person
  send: (userId: string, messages: ChatMsg[], firstName?: string) =>
    http.post<ChatReply>(`/users/${enc(userId)}/chat`, { messages, first_name: firstName }, 30000),
};

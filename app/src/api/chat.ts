// Chat with Mo: the backend answers with Claude and the person's live data (backend/glyco/routes/chat.py).
import { enc, http } from './client';
import type { ChatMsg } from '../store';

export const chat = {
  // whole conversation, oldest first, last message from « me »
  send: (userId: string, messages: ChatMsg[]) => http.post<{ reply: string }>(`/users/${enc(userId)}/chat`, { messages }, 30000),
};

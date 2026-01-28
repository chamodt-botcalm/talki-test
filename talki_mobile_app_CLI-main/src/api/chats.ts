import api from '../config/api';

function ensureOk<T extends { status: number }>(data: T, fallbackMsg: string): T {
  if (!data || typeof data.status !== 'number') throw new Error(fallbackMsg);
  if (data.status !== 200) throw new Error((data as any).message || (data as any).msg || fallbackMsg);
  return data;
}

export type ChatMessage = {
  _id: string;
  sender: string;
  reciever: string;
  type: string;
  message: string;
  reply?: boolean;
  replyTo?: string;
  forwarded?: boolean;
  forwardedFrom?: string;
  replyMsg?: string;
  seen?: boolean;
  edited?: boolean;
  senderDeleted?: boolean;
  recieverDeleted?: boolean;
  senderPinned?: boolean;
  recieverPinned?: boolean;
  senderSaved?: boolean;
  recieverSaved?: boolean;
  createdat?: string;
  seenat?: string;
  img?: string;
  status?: string;
};

export async function getChatHistory(sender: string, reciever: string): Promise<{ data: ChatMessage[]; delmsgs: ChatMessage[] }> {
  const { data } = await api.get(
    `/getChatHistory?sender=${encodeURIComponent(sender)}&reciever=${encodeURIComponent(reciever)}`,
  );
  const ok = ensureOk<{ status: number; data: ChatMessage[]; delmsgs: ChatMessage[] }>(data, 'Failed to load chat history');
  return { data: ok.data || [], delmsgs: ok.delmsgs || [] };
}

export async function markChatHistory(sender: string, reciever: string): Promise<void> {
  const { data } = await api.get(
    `/markChatHistory?sender=${encodeURIComponent(sender)}&reciever=${encodeURIComponent(reciever)}`,
  );
  ensureOk<{ status: number; msg?: string }>(data, 'Failed to mark chat as seen');
}

export async function muteChat(userid: string, muteduserid: string): Promise<void> {
  const { data } = await api.get(
    `/muteChat?userid=${encodeURIComponent(userid)}&muteduserid=${encodeURIComponent(muteduserid)}`,
  );
  ensureOk<{ status: number; msg?: string }>(data, 'Failed to mute/unmute chat');
}

export async function archiveChat(userid: string, archiveuserid: string): Promise<void> {
  const { data } = await api.get(
    `/archiveChat?userid=${encodeURIComponent(userid)}&archiveuserid=${encodeURIComponent(archiveuserid)}`,
  );
  ensureOk<{ status: number; msg?: string }>(data, 'Failed to archive chat');
}

export async function deleteChat(user: string, otheruser: string, type: 1 | 2 = 2): Promise<void> {
  const { data } = await api.post('/deleteChat', { user, otheruser, type });
  ensureOk<{ status: number; msg?: string }>(data, 'Failed to delete chat');
}

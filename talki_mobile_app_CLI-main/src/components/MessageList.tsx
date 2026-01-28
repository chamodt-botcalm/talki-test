import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  Dimensions,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { useNavigation } from '@react-navigation/native';
import { create } from 'zustand';

import { images } from '../constants/images';
import { screenMap } from '../constants/screenMap';
import { scaleHeight, scaleWidth } from '../constants/size';
import { getUser } from '../storage/userStorage';
import { getUserList, type ChatListMessage, type UserListItem } from '../api/user';
import { archiveChat, deleteChat, muteChat } from '../api/chats';

interface MessageListProps {
  /** Used by tablet layout (ChatScreen) to show the right side message view */
  onChatSelect?: (otherUserId: string) => void;
  /** Optional: update unread badge on top-level */
  onTotalMessagesChange?: (count: number) => void;
}

type ChatRow = {
  key: string;
  otherUserId: string;
  userName: string;
  walletAddress: string;
  userImage: string;
  preview: string;
  hasSeen: boolean;
  hasPin: boolean;
  unreadCount: number;
  dateLabel: string;
  rawUser: UserListItem;
  rawMsg?: ChatListMessage;
};

function formatChatDate(input?: string) {
  if (!input) return '';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (sameDay) {
    let hours = d.getHours();
    const minutes = d.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const mm = minutes < 10 ? `0${minutes}` : String(minutes);
    return `${hours}:${mm} ${ampm}`;
  }
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function messagePreviewText(m?: ChatListMessage) {
  if (!m) return '';
  if (m.type === 'image') return '📷 Photo';
  if (m.type === 'audio') return '🎧 Audio';
  if (m.type === 'file') return '📄 File';
  return m.message || '';
}

// ====== GLOBAL STORES (used by tablet mode) ======
interface MessageStore {
  totalMessages: number;
  setTotalMessages: (val: number) => void;
}

export const useMessageStore = create<MessageStore>((set) => ({
  totalMessages: 0,
  setTotalMessages: (val: number) => set({ totalMessages: val }),
}));

interface ChatSelectionStore {
  selectedUser: UserListItem | null;
  setSelectedUser: (u: UserListItem | null) => void;
}

export const useChatSelectionStore = create<ChatSelectionStore>((set) => ({
  selectedUser: null,
  setSelectedUser: (u) => set({ selectedUser: u }),
}));

const MessageList: React.FC<MessageListProps> = ({ onChatSelect, onTotalMessagesChange }) => {
  const navigation = useNavigation<any>();
  const { setTotalMessages } = useMessageStore();
  const { setSelectedUser } = useChatSelectionStore();

  const [meId, setMeId] = useState<string | null>(null);
  const [rows, setRows] = useState<ChatRow[]>([]);
  const [dimensions, setDimensions] = useState({
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  });

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setDimensions({ width: window.width, height: window.height });
    });
    return () => subscription?.remove?.();
  }, []);

  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [navigation]);

  const load = useCallback(async () => {
    const u = await getUser();
    if (!u?._id) {
      setMeId(null);
      setRows([]);
      setTotalMessages(0);
      onTotalMessagesChange?.(0);
      return;
    }

    setMeId(u._id);
    const { users, msgs } = await getUserList(u._id);

    const rowsBuilt: ChatRow[] = (users || []).map((usr) => {
      const last = (msgs || []).find(
        (m) =>
          (String(m.sender) === String(usr.userid) && String(m.reciever) === String(u._id)) ||
          (String(m.reciever) === String(usr.userid) && String(m.sender) === String(u._id)),
      );

      const lastIsFromOther = last ? String(last.sender) === String(usr.userid) : false;
      // Backend doesn't provide real unread count; we approximate from last msg only
      const unread = last && lastIsFromOther && (last as any).seen === false ? 1 : 0;

      return {
        key: String(usr._id || usr.userid),
        otherUserId: String(usr.userid),
        userName: usr.username || `${usr.firstname || ''} ${usr.lastname || ''}`.trim(),
        walletAddress: usr.walletAddress || '',
        userImage: usr.image || '',
        preview: messagePreviewText(last),
        // show “seen” only for MY outgoing message
        hasSeen: last ? String(last.sender) === String(u._id) && (last as any).seen === true : false,
        hasPin: !!usr.pinned,
        unreadCount: unread,
        dateLabel: (last as any)?.createdat
          ? formatChatDate((last as any).createdat)
          : (last as any)?.date
          ? formatChatDate((last as any).date)
          : '',
        rawUser: usr,
        rawMsg: last,
      };
    });

    rowsBuilt.sort((a, b) => {
      if (a.hasPin !== b.hasPin) return a.hasPin ? -1 : 1;
      const ad = (a.rawMsg as any)?.createdat || (a.rawMsg as any)?.date || '';
      const bd = (b.rawMsg as any)?.createdat || (b.rawMsg as any)?.date || '';
      return String(bd).localeCompare(String(ad));
    });

    setRows(rowsBuilt);

    const totalUnreadCount = rowsBuilt.reduce((sum, r) => sum + (r.unreadCount || 0), 0);
    setTotalMessages(totalUnreadCount);
    onTotalMessagesChange?.(totalUnreadCount);
  }, [onTotalMessagesChange, setTotalMessages]);

  useEffect(() => {
    load().catch(() => setRows([]));
  }, [load]);

  const deleteChatRow = async (otherUserId: string) => {
    if (!meId) return;
    try {
      await deleteChat(meId, otherUserId, 2);
      setRows((prev) => prev.filter((r) => r.otherUserId !== otherUserId));
    } catch (e: any) {
      Alert.alert('Delete failed', e?.message || 'Could not delete chat');
    }
  };

  const toggleMute = async (otherUserId: string) => {
    if (!meId) return;
    try {
      await muteChat(meId, otherUserId);
    } catch (e: any) {
      Alert.alert('Mute failed', e?.message || 'Could not mute chat');
    }
  };

  const archiveChatRow = async (otherUserId: string) => {
    if (!meId) return;
    try {
      await archiveChat(meId, otherUserId);
      setRows((prev) => prev.filter((r) => r.otherUserId !== otherUserId));
    } catch (e: any) {
      Alert.alert('Archive failed', e?.message || 'Could not archive chat');
    }
  };

  const renderRightActions = (otherUserId: string) => (
    <View style={styles.actionsContainer}>
      <Pressable style={styles.muteBtn} onPress={() => toggleMute(otherUserId)}>
        <Image source={images.mutee} style={styles.image} />
        <Text style={styles.muteText}>Mute</Text>
      </Pressable>
      <Pressable style={styles.deleteBtn} onPress={() => deleteChatRow(otherUserId)}>
        <Image
          source={images.deletee}
          style={[styles.image, { width: scaleWidth(20), height: scaleHeight(28) }]}
        />
        <Text style={styles.deleteText}>Delete</Text>
      </Pressable>
      <Pressable style={styles.archiveBtn} onPress={() => archiveChatRow(otherUserId)}>
        <Image source={images.archivee} style={styles.image} />
        <Text style={styles.archiveText}>Archive</Text>
      </Pressable>
    </View>
  );

  const data = useMemo(() => rows, [rows]);

  return (
    <View
      style={{
        width: '100%',
        borderRightColor: 'rgba(60, 60, 67, 0.29)',
        borderRightWidth: dimensions.width >= 600 ? 1 : 0,
      }}
    >
      <View style={{ marginTop: 23, marginBottom: 100 }}>
        {data.map((item) => (
          <Swipeable
            key={item.key}
            renderRightActions={() => renderRightActions(item.otherUserId)}
            overshootRight
          >
            <Pressable
              onPress={() => {
                setSelectedUser(item.rawUser);
                onChatSelect?.(item.otherUserId);

                if (!onChatSelect) {
                  navigation.navigate(screenMap.messageScreen, {
                    otherUser: item.rawUser,
                  });
                }
              }}
            >
              <View
                style={{
                  borderBottomColor: 'rgba(60, 60, 67, 0.29)',
                  borderBottomWidth: 1,
                  paddingVertical: 7,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginLeft: 10,
                    marginRight: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                    <Image
                      source={item.userImage ? { uri: item.userImage } : images.oval}
                      style={{ width: 62, height: 62, borderRadius: 40 }}
                    />

                    <View style={{ flexDirection: 'column', marginLeft: 11, flex: 1 }}>
                      <Text style={{ fontWeight: 'bold' }} numberOfLines={1}>
                        {item.userName}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#666' }} numberOfLines={1}>
                        {item.walletAddress}
                      </Text>
                      <Text style={{ color: '#8E8E93', marginTop: 4 }} numberOfLines={1}>
                        {item.preview}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={{
                      alignItems: 'flex-end',
                      justifyContent: 'space-between',
                      height: 62,
                      paddingVertical: 4,
                      flexDirection: 'column',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      {item.hasSeen && (
                        <Image
                          source={images.checkMark}
                          style={{ width: 30, height: 30, tintColor: '#34C759' }}
                        />
                      )}
                      <Text style={{ fontSize: 14, color: '#8E8E93', fontWeight: '400' }}>
                        {item.dateLabel}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {item.hasPin && (
                        <Image
                          source={images.pin}
                          style={{ width: 14, height: 14, tintColor: '#8E8E93' }}
                        />
                      )}

                      {item.unreadCount > 0 && (
                        <View
                          style={{
                            backgroundColor: '#232323',
                            borderRadius: 12,
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            width: 30,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#D9FD00' }}>
                            {item.unreadCount}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            </Pressable>
          </Swipeable>
        ))}
      </View>
    </View>
  );
};

export default MessageList;

const styles = StyleSheet.create({
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  muteBtn: {
    flexDirection: 'column',
    gap: scaleHeight(9),
    borderTopEndRadius: 10,
    borderBottomEndRadius: 10,
    backgroundColor: '#232323',
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: '100%',
    zIndex: 2,
  },
  muteText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  deleteBtn: {
    flexDirection: 'column',
    gap: scaleHeight(9),
    borderTopEndRadius: 10,
    borderBottomEndRadius: 10,
    backgroundColor: '#DBFF00',
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: '100%',
    marginRight: -10,
    marginLeft: -10,
    zIndex: 1,
  },
  deleteText: {
    color: 'black',
    fontWeight: 'bold',
    fontSize: 16,
  },
  archiveBtn: {
    flexDirection: 'column',
    gap: scaleHeight(9),
    backgroundColor: '#BBBBC3',
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: '100%',
  },
  archiveText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  image: {
    width: scaleWidth(25),
    height: scaleHeight(25),
  },
});

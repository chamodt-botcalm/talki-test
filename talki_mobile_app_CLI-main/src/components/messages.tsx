import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  Text,
  View,
} from 'react-native';

import { API_BASE_URL } from '../config/env';
import { images } from '../constants/images';
import type { ChatMessage } from '../api//chats';
import { getChatHistory, markChatHistory } from '../api/chats';

type Props = {
  /** Current logged-in user's Mongo _id */
  myId: string;
  /** Other user's Mongo _id */
  otherId: string;
};

function formatTime(input?: string) {
  if (!input) return '';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';

  let hours = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const mm = minutes < 10 ? `0${minutes}` : String(minutes);
  return `${hours}:${mm} ${ampm}`;
}

function resolveMediaUrl(filename: string) {
  return `${API_BASE_URL}/uploads/media/${encodeURIComponent(filename)}`;
}

export default function Messages({ myId, otherId }: Props) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [items, setItems] = useState<ChatMessage[]>([]);

  const load = useCallback(async () => {
    const res = await getChatHistory(myId, otherId);
    setItems(res.data || []);

    // Mark OTHER -> ME messages as seen
    await markChatHistory(otherId, myId);
  }, [myId, otherId]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        await load();
      } catch {
        if (mounted) setItems([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [load]);

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const data = useMemo(() => items, [items]);

  const renderItem = ({ item }: { item: ChatMessage }) => {
    const isMe = String(item.sender) === String(myId);
    const time = formatTime(item.createdat);

    let content: React.ReactNode;
    if (item.type === 'image' && item.message) {
      content = (
        <Image
          source={{ uri: resolveMediaUrl(item.message) }}
          style={{ width: 220, height: 220, borderRadius: 14 }}
          resizeMode="cover"
        />
      );
    } else if ((item.type === 'audio' || item.type === 'file') && item.message) {
      content = (
        <Text style={{ color: isMe ? '#FFFFFF' : '#000000', fontSize: 14 }}>
          {item.type === 'audio' ? '🎧 ' : '📄 '}
          {item.message}
        </Text>
      );
    } else {
      content = (
        <Text style={{ color: isMe ? '#FFFFFF' : '#000000', fontSize: 14 }}>
          {item.message || ''}
        </Text>
      );
    }

    return (
      <View style={{ alignItems: isMe ? 'flex-end' : 'flex-start' }}>
        <View
          style={{
            alignItems: isMe ? 'flex-end' : 'flex-start',
            backgroundColor: isMe ? '#232323' : '#F7F7F7',
            paddingVertical: 14,
            marginVertical: 5,
            paddingHorizontal: 14,
            borderRadius: 20,
            maxWidth: '82%',
          }}
        >
          {content}

          <View style={{ flexDirection: 'row', marginTop: 8, alignItems: 'center', gap: 6 }}>
            <Text style={{ color: isMe ? '#D9FD00' : '#8E8E93', fontSize: 11 }}>{time}</Text>

            {isMe ? (
              item.seen ? (
                <Image
                  source={images.checkMark}
                  style={{ width: 14, height: 7, tintColor: '#D9FD00' }}
                />
              ) : (
                <Image source={images.check} style={{ width: 8, height: 8, tintColor: '#D9FD00' }} />
              )
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={{ paddingVertical: 20 }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <FlatList
      data={data}
      keyExtractor={(m) => String(m._id)}
      renderItem={renderItem}
      contentContainerStyle={{ padding: 10, paddingBottom: 100, marginTop: 28 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    />
  );
}

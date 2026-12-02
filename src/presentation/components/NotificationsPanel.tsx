import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { AppNotification, NotificationType } from "@/data/services/NotificationApiClient";
import { formatDateTime } from "@/shared/utils/formatters";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";

interface NotificationsPanelProps {
  visible: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

const ICON_BY_TYPE: Record<NotificationType, keyof typeof Ionicons.glyphMap> = {
  announcement: "megaphone-outline",
  payment_confirmed: "checkmark-circle-outline",
  trial_ending: "time-outline",
  subscription_expiring: "alert-circle-outline",
  subscription_expired: "close-circle-outline",
};

export function NotificationsPanel({ visible, notifications, onClose, onMarkRead, onMarkAllRead }: NotificationsPanelProps) {
  const hasUnread = notifications.some((item) => !item.read);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* stopPropagation via Pressable aninhado evita que um toque dentro do painel feche o modal */}
        <Pressable style={styles.panel} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={styles.title}>Notificações</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={ticketColors.textMuted} />
            </Pressable>
          </View>

          {hasUnread && (
            <Pressable onPress={onMarkAllRead} hitSlop={8} style={styles.markAllRow}>
              <Text style={styles.markAllText}>Marcar todas como lidas</Text>
            </Pressable>
          )}

          <FlatList
            data={notifications}
            keyExtractor={(item) => item.id}
            style={styles.list}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="notifications-off-outline" size={28} color={ticketColors.textFaint} />
                <Text style={styles.emptyText}>Nenhuma notificação por enquanto.</Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                style={[styles.item, !item.read && styles.itemUnread]}
                onPress={() => !item.read && onMarkRead(item.id)}
              >
                <View style={styles.itemIconBadge}>
                  <Ionicons name={ICON_BY_TYPE[item.type]} size={18} color={ticketColors.accent} />
                </View>
                <View style={styles.itemTextGroup}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemMessage}>{item.message}</Text>
                  <Text style={styles.itemDate}>{formatDateTime(item.createdAt)}</Text>
                </View>
                {!item.read && <View style={styles.unreadDot} />}
              </Pressable>
            )}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  panel: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "80%",
    backgroundColor: ticketColors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    paddingTop: 18,
    paddingBottom: 8,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 18,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
  },
  markAllRow: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  markAllText: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.link,
  },
  list: {
    marginTop: 12,
  },
  separator: {
    height: 1,
    backgroundColor: ticketColors.inputBorder,
    marginHorizontal: 20,
  },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  itemUnread: {
    backgroundColor: ticketColors.cardAlt,
  },
  itemIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.card,
  },
  itemTextGroup: {
    flex: 1,
    gap: 3,
  },
  itemTitle: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  itemMessage: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    lineHeight: 18,
  },
  itemDate: {
    fontSize: 11,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textFaint,
    marginTop: 2,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: ticketColors.accent,
    marginTop: 6,
  },
  empty: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
  },
});

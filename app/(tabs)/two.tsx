import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/Colors';
import { subscribeToMyReports } from '@/lib/services/reports';
import type { CampusReport } from '@/types/models';

function formatDate(timestamp: any): string {
  if (!timestamp?.toDate) return 'Date unavailable';

  return timestamp.toDate().toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLabel(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const statusStyles: Record<
  string,
  { color: string; bg: string; border: string }
> = {
  open: { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  in_progress: { color: '#4F46E5', bg: '#EEF2FF', border: '#C7D2FE' },
  resolved: { color: '#047857', bg: '#ECFDF5', border: '#A7F3D0' },
  rejected: { color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA' },
};

export default function MyReportsScreen() {
  const insets = useSafeAreaInsets();
  const [reports, setReports] = useState<CampusReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);

    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeToMyReports(
        (updatedReports) => {
          setReports(updatedReports);
          setLoading(false);
          setError(null);
        },
        (subscriptionError) => {
          setError(subscriptionError.message);
          setLoading(false);
        }
      );
    } catch (subscriptionError) {
      setError(
        subscriptionError instanceof Error
          ? subscriptionError.message
          : 'Unable to load your reports.'
      );
      setLoading(false);
    }

    return () => {
      unsubscribe?.();
    };
  }, [retryKey]);

  const handleRefresh = () => {
    setRetryKey((current) => current + 1);
  };

  const renderReport = ({ item }: { item: CampusReport }) => {
    const statusMeta = statusStyles[item.status] || {
      color: '#656272',
      bg: '#F4F4F6',
      border: '#ECECEF',
    };

    return (
      <Pressable
        style={({ pressed }) => [
          styles.reportCard,
          pressed && styles.cardPressed,
        ]}
        onPress={() =>
          router.push({
            pathname: '/report/[id]',
            params: { id: item.id },
          })
        }
      >
        <View style={styles.cardHeader}>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>
              {formatLabel(item.category).toUpperCase()}
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: statusMeta.bg,
                borderColor: statusMeta.border,
              },
            ]}
          >
            <Text style={[styles.statusText, { color: statusMeta.color }]}>
              {formatLabel(item.status)}
            </Text>
          </View>
        </View>

        <Text style={styles.reportTitle}>{item.title}</Text>

        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>

        <View style={styles.cardDivider} />

        <View style={styles.cardFooter}>
          <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>

          <Text style={styles.viewDetailsText}>View details →</Text>
        </View>
      </Pressable>
    );
  };

  if (loading && reports.length === 0) {
    return (
      <View
        style={[
          styles.container,
          styles.center,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
      >
        <ActivityIndicator size="large" color={Palette.primary} />
        <Text style={styles.helperText}>Loading your reports...</Text>
      </View>
    );
  }

  if (error && reports.length === 0) {
    return (
      <View
        style={[
          styles.container,
          styles.center,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
      >
        <Text style={styles.errorTitle}>Couldn't load your reports</Text>
        <Text style={styles.helperText}>{error}</Text>

        <Pressable
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={handleRefresh}
        >
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.heading}>My Reports</Text>
        <Text style={styles.subtitle}>
          Track the campus issues you've reported.
        </Text>
      </View>

      <FlatList
        data={reports}
        keyExtractor={(item) => item.id}
        renderItem={renderReport}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          reports.length === 0 ? styles.emptyList : styles.list
        }
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={handleRefresh}
            tintColor={Palette.primary}
            colors={[Palette.primary]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <SymbolView
                name={{
                  ios: 'doc.text.magnifyingglass',
                  android: 'description',
                  web: 'description',
                }}
                tintColor={Palette.textMuted}
                size={28}
              />
            </View>

            <Text style={styles.emptyTitle}>No reports yet</Text>
            <Text style={styles.emptyText}>
              Reports you create will appear here.
            </Text>

            <Pressable
              style={({ pressed }) => [
                styles.createButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => router.push('/create-report')}
            >
              <Text style={styles.createButtonText}>+ Create a report</Text>
            </Pressable>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: Palette.textSecondary,
    marginTop: 3,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 32,
  },
  emptyList: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  reportCard: {
    backgroundColor: Palette.card,
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Palette.cardBorder,
    ...Platform.select({
      ios: {
        shadowColor: '#2C072A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
      },
      default: {},
    }),
  },
  cardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.995 }],
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryBadge: {
    backgroundColor: Palette.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryText: {
    color: Palette.primary,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  reportTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: Palette.textPrimary,
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  description: {
    fontSize: 13.5,
    lineHeight: 20,
    color: Palette.textSecondary,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F2F2F5',
    marginVertical: 14,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 11.5,
    color: Palette.textMuted,
  },
  viewDetailsText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Palette.primary,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  helperText: {
    fontSize: 13.5,
    color: Palette.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
    paddingHorizontal: 30,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#EFEFEF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  emptyText: {
    fontSize: 13,
    color: Palette.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 19,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#DC2626',
  },
  retryButton: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    marginTop: 18,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  createButton: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    ...Platform.select({
      ios: {
        shadowColor: Palette.primary,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
      default: {},
    }),
  },
  createButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
    letterSpacing: 0.2,
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});

import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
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
import { getPublishedPolls } from '@/lib/services/polls';
import type { CampusPoll } from '@/types/models';

export default function PollsScreen() {
  const insets = useSafeAreaInsets();
  const [polls, setPolls] = useState<CampusPoll[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPolls = useCallback(async () => {
    try {
      setError(null);

      const data = await getPublishedPolls();

      // Display polls with the newest creation date first.
      data.sort(
        (a, b) => b.createdAt.toMillis() - a.createdAt.toMillis()
      );

      setPolls(data);
    } catch (err) {
      console.error('Error loading polls:', err);
      setError('Unable to load polls. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPolls();
  }, [loadPolls]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadPolls();
  };

  const renderPoll = ({ item }: { item: CampusPoll }) => {
    const now = Date.now();
    const startsAt = item.startsAt.toMillis();
    const endsAt = item.endsAt.toMillis();

    let availability = 'Upcoming';
    let statusStyle = styles.upcomingStatus;

    if (now >= startsAt && now < endsAt) {
      availability = 'Voting open';
      statusStyle = styles.openStatus;
    } else if (now >= endsAt) {
      availability = 'Voting ended';
      statusStyle = styles.closedStatus;
    }

    return (
      <View style={styles.pollCard}>
        <View style={styles.cardHeader}>
          <View style={styles.pollTag}>
            <Text style={styles.pollLabel}>CAMPUS POLL</Text>
          </View>

          <View style={[styles.statusBadge, statusStyle]}>
            <Text style={[styles.statusText, statusStyle]}>
              {availability}
            </Text>
          </View>
        </View>

        <Text style={styles.pollTitle}>{item.title}</Text>

        <Text style={styles.description}>{item.description}</Text>

        <View style={styles.divider} />

        <Text style={styles.optionsHeading}>
          {item.options.length} voting options
        </Text>

        {item.options.map((option) => (
          <View key={option.id} style={styles.option}>
            <Text style={styles.optionText}>{option.label}</Text>
          </View>
        ))}

        <View style={styles.dateContainer}>
          <Text style={styles.dateText}>
            Starts: {item.startsAt.toDate().toLocaleString()}
          </Text>

          <Text style={styles.dateText}>
            Ends: {item.endsAt.toDate().toLocaleString()}
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.voteButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() =>
            router.push({
              pathname: '/poll-details',
              params: { pollId: item.id },
            })
          }
        >
          <Text style={styles.voteButtonText}>View Poll & Vote →</Text>
        </Pressable>
      </View>
    );
  };

  if (loading && polls.length === 0) {
    return (
      <View
        style={[
          styles.container,
          styles.center,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
      >
        <ActivityIndicator size="large" color={Palette.primary} />
        <Text style={styles.message}>Loading polls...</Text>
      </View>
    );
  }

  if (error && polls.length === 0) {
    return (
      <View
        style={[
          styles.container,
          styles.center,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
      >
        <Text style={styles.error}>{error}</Text>
        <Pressable
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={loadPolls}
        >
          <Text style={styles.retryButtonText}>Tap here to retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
      {/* Top Header */}
      <View style={styles.headingContainer}>
        <View style={styles.headingTextContainer}>
          <Text style={styles.heading}>Campus Polls</Text>
          <Text style={styles.subheading}>
            Share your opinion and participate in campus decisions.
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.createPollButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.push('/create-polls')}
        >
          <Text style={styles.createPollButtonText}>+ Create a Poll</Text>
        </Pressable>
      </View>

      {error && <Text style={styles.errorBanner}>{error}</Text>}

      <FlatList
        data={polls}
        keyExtractor={(item) => item.id}
        renderItem={renderPoll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          polls.length === 0 ? styles.emptyContainer : styles.list
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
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
                  ios: 'chart.bar.fill',
                  android: 'poll',
                  web: 'poll',
                }}
                tintColor={Palette.textMuted}
                size={28}
              />
            </View>
            <Text style={styles.emptyTitle}>No polls available</Text>
            <Text style={styles.emptyText}>
              Published campus polls will appear here.
            </Text>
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
  headingContainer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headingTextContainer: {
    flex: 1,
    marginRight: 12,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: -0.5,
  },
  subheading: {
    fontSize: 13,
    color: Palette.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  createPollButton: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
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
  createPollButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 32,
  },
  pollCard: {
    backgroundColor: Palette.card,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  pollTag: {
    backgroundColor: Palette.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pollLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Palette.primary,
    letterSpacing: 0.8,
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
  openStatus: {
    color: '#047857',
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  closedStatus: {
    color: '#656272',
    backgroundColor: '#F4F4F6',
    borderColor: '#ECECEF',
  },
  upcomingStatus: {
    color: '#B45309',
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  pollTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.textPrimary,
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  description: {
    fontSize: 13.5,
    color: Palette.textSecondary,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: '#F2F2F5',
    marginVertical: 14,
  },
  optionsHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.textMuted,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  option: {
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#EFEFF2',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    marginBottom: 8,
  },
  optionText: {
    fontSize: 13.5,
    color: Palette.textPrimary,
    fontWeight: '500',
  },
  dateContainer: {
    marginTop: 10,
    gap: 4,
  },
  dateText: {
    fontSize: 11.5,
    color: Palette.textMuted,
  },
  voteButton: {
    backgroundColor: Palette.primary,
    paddingVertical: 13,
    borderRadius: 999,
    alignItems: 'center',
    marginTop: 16,
    ...Platform.select({
      ios: {
        shadowColor: Palette.primary,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.18,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
      default: {},
    }),
  },
  voteButtonText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  message: {
    fontSize: 13.5,
    color: Palette.textSecondary,
    marginTop: 10,
    textAlign: 'center',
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
    lineHeight: 19,
  },
  error: {
    color: '#DC2626',
    textAlign: 'center',
    fontSize: 13.5,
  },
  errorBanner: {
    color: '#DC2626',
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: Palette.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});

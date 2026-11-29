import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/Colors';
import { auth } from '@/lib/firebase';
import {
  getPollById,
  getPollResults,
  hasUserVoted,
  submitVote,
} from '@/lib/services/polls';
import type { CampusPoll, PollOptionResult } from '@/types/models';

export default function PollDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { pollId } = useLocalSearchParams<{ pollId: string }>();

  const [poll, setPoll] = useState<CampusPoll | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [hasVoted, setHasVoted] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Results state
  const [results, setResults] = useState<PollOptionResult[] | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsError, setResultsError] = useState<string | null>(null);
  const [resultsRequested, setResultsRequested] = useState(false);

  // Used to refresh the poll lifecycle while this screen is open.
  const [now, setNow] = useState(Date.now());

  const loadPoll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setResults(null);
      setResultsError(null);
      setResultsRequested(false);

      if (!pollId) {
        throw new Error('Poll ID is missing.');
      }

      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error('Please log in to view this poll.');
      }

      const pollData = await getPollById(pollId);

      if (!pollData) {
        throw new Error('This poll could not be found.');
      }

      setPoll(pollData);

      const alreadyVoted = await hasUserVoted(pollId, currentUser.uid);

      setHasVoted(alreadyVoted);
    } catch (err) {
      console.error('Error loading poll:', err);

      setError(
        err instanceof Error ? err.message : 'Unable to load this poll.'
      );
    } finally {
      setLoading(false);
    }
  }, [pollId]);

  useEffect(() => {
    loadPoll();
  }, [loadPoll]);

  // Refresh time every 30 seconds so the screen recognises expiry.
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // Fetch results only after the poll has expired.
  useEffect(() => {
    if (!poll || !pollId) {
      return;
    }

    const isExpired = now >= poll.endsAt.toMillis();

    const resultsAllowed =
      poll.status === 'published' || poll.status === 'closed';

    if (!isExpired || !resultsAllowed || resultsRequested) {
      return;
    }

    let cancelled = false;

    const fetchResults = async () => {
      try {
        setResultsRequested(true);
        setResultsLoading(true);
        setResultsError(null);

        const pollResults = await getPollResults(pollId);

        if (!cancelled) {
          setResults(pollResults);
        }
      } catch (err) {
        console.error('Error loading poll results:', err);

        if (!cancelled) {
          setResultsError(
            err instanceof Error
              ? err.message
              : 'Unable to load poll results.'
          );
        }
      } finally {
        if (!cancelled) {
          setResultsLoading(false);
        }
      }
    };

    fetchResults();

    return () => {
      cancelled = true;
    };
  }, [poll, pollId, now, resultsRequested]);

  const handleVote = async () => {
    if (!poll || !selectedOption || !pollId) {
      setError('Please select an option before submitting.');
      return;
    }

    const currentUser = auth.currentUser;

    if (!currentUser) {
      setError('Please log in before voting.');
      return;
    }

    const currentTime = Date.now();

    if (poll.status !== 'published') {
      setError('This poll is not accepting votes.');
      return;
    }

    if (currentTime < poll.startsAt.toMillis()) {
      setError('Voting has not started yet.');
      return;
    }

    if (currentTime >= poll.endsAt.toMillis()) {
      setError('Voting for this poll has ended.');
      setNow(currentTime);
      return;
    }

    if (hasVoted) {
      setError('You have already voted in this poll.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      setMessage(null);

      await submitVote(pollId, currentUser.uid, selectedOption);

      setHasVoted(true);
      setSelectedOption(null);

      setMessage('Your vote has been submitted successfully.');
    } catch (err) {
      console.error('Error submitting vote:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your vote. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryResults = () => {
    setResultsRequested(false);
    setResultsError(null);
  };

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          styles.center,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
      >
        <ActivityIndicator size="large" color={Palette.primary} />
        <Text style={styles.infoText}>Loading poll...</Text>
      </View>
    );
  }

  if (error && !poll) {
    return (
      <View
        style={[
          styles.container,
          styles.center,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
      >
        <Text style={styles.errorText}>{error}</Text>
        <Pressable
          style={({ pressed }) => [
            styles.backButtonCenter,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonCenterText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  if (!poll) {
    return null;
  }

  const startsAt = poll.startsAt.toMillis();
  const endsAt = poll.endsAt.toMillis();

  const isUpcoming = now < startsAt;
  const isExpired = now >= endsAt;

  const isOpen = poll.status === 'published' && !isUpcoming && !isExpired;

  const resultsAllowed =
    poll.status === 'published' || poll.status === 'closed';

  const showResults = isExpired && resultsAllowed;

  let statusText = 'Voting open';
  let statusBadgeStyle = styles.openStatusBadge;
  let statusTextStyle = styles.openStatusText;

  if (poll.status !== 'published' && poll.status !== 'closed') {
    statusText = 'Poll unavailable';
    statusBadgeStyle = styles.closedStatusBadge;
    statusTextStyle = styles.closedStatusText;
  } else if (isUpcoming) {
    statusText = 'Voting has not started';
    statusBadgeStyle = styles.upcomingStatusBadge;
    statusTextStyle = styles.upcomingStatusText;
  } else if (isExpired) {
    statusText = 'Voting has ended';
    statusBadgeStyle = styles.closedStatusBadge;
    statusTextStyle = styles.closedStatusText;
  }

  const totalVotes =
    results?.reduce((total, item) => total + item.count, 0) ?? 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 16) },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Pressable
        onPress={() => router.back()}
        style={({ pressed }) => [
          styles.backButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text style={styles.backText}>‹  Back to polls</Text>
      </Pressable>

      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <View style={styles.pollTag}>
            <Text style={styles.pollLabel}>CAMPUS POLL</Text>
          </View>

          <View style={[styles.statusBadge, statusBadgeStyle]}>
            <Text style={[styles.statusText, statusTextStyle]}>
              {statusText}
            </Text>
          </View>
        </View>

        <Text style={styles.title}>{poll.title}</Text>

        <Text style={styles.description}>{poll.description}</Text>

        <View style={styles.divider} />

        {showResults ? (
          <>
            <Text style={styles.sectionTitle}>Poll Results</Text>
            <Text style={styles.helperText}>
              Final results are available because voting has concluded.
            </Text>

            {resultsLoading && (
              <View style={styles.resultsLoading}>
                <ActivityIndicator size="small" color={Palette.primary} />
                <Text style={styles.infoText}>Calculating results...</Text>
              </View>
            )}

            {resultsError && (
              <View style={styles.notice}>
                <Text style={styles.errorText}>{resultsError}</Text>
                <Pressable
                  onPress={handleRetryResults}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>
                    Retry loading results
                  </Text>
                </Pressable>
              </View>
            )}

            {results && (
              <>
                <View style={styles.totalVotesContainer}>
                  <Text style={styles.totalVotesNumber}>{totalVotes}</Text>
                  <Text style={styles.totalVotesLabel}>Total votes cast</Text>
                </View>

                {poll.options.map((option) => {
                  const result = results.find(
                    (item) => item.optionId === option.id
                  );

                  const count = result?.count ?? 0;

                  const percentage =
                    totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

                  return (
                    <View key={option.id} style={styles.resultItem}>
                      <View style={styles.resultHeader}>
                        <Text style={styles.resultOptionText}>
                          {option.label}
                        </Text>

                        <Text style={styles.resultCountText}>
                          {count} ({percentage}%)
                        </Text>
                      </View>

                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${percentage}%` },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}

                {totalVotes === 0 && (
                  <View style={styles.notice}>
                    <Text style={styles.noticeText}>
                      No votes were cast for this poll.
                    </Text>
                  </View>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Select your answer</Text>
            <Text style={styles.helperText}>
              Choose one option. You can only vote once.
            </Text>

            {poll.options.map((option) => {
              const selected = selectedOption === option.id;

              return (
                <Pressable
                  key={option.id}
                  disabled={!isOpen || hasVoted || submitting}
                  onPress={() => {
                    setSelectedOption(option.id);
                    setError(null);
                  }}
                  style={[
                    styles.option,
                    selected && styles.selectedOption,
                    (!isOpen || hasVoted) && styles.disabledOption,
                  ]}
                >
                  <View
                    style={[
                      styles.radio,
                      selected && styles.selectedRadio,
                    ]}
                  >
                    {selected && <View style={styles.radioInner} />}
                  </View>

                  <Text
                    style={[
                      styles.optionText,
                      selected && styles.selectedOptionText,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}

            {hasVoted && (
              <View style={styles.noticeSuccess}>
                <Text style={styles.noticeSuccessText}>
                  You have already voted in this poll. Thank you for participating.
                </Text>
              </View>
            )}

            {isUpcoming && (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>
                  Voting will open when the poll starts.
                </Text>
              </View>
            )}

            {isExpired && (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>
                  Voting has ended. Results are being prepared.
                </Text>
              </View>
            )}

            {!resultsAllowed && (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>
                  This poll is currently unavailable for voting.
                </Text>
              </View>
            )}

            {message && (
              <View style={styles.noticeSuccess}>
                <Text style={styles.noticeSuccessText}>{message}</Text>
              </View>
            )}

            {error && (
              <View style={styles.noticeError}>
                <Text style={styles.noticeErrorText}>{error}</Text>
              </View>
            )}

            {isOpen && !hasVoted && (
              <Pressable
                onPress={handleVote}
                disabled={!selectedOption || submitting}
                style={({ pressed }) => [
                  styles.submitButton,
                  (!selectedOption || submitting) &&
                    styles.submitButtonDisabled,
                  pressed && styles.buttonPressed,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Submit Vote</Text>
                )}
              </Pressable>
            )}
          </>
        )}

        <View style={styles.dateContainer}>
          <Text style={styles.dateText}>
            Starts: {poll.startsAt.toDate().toLocaleString()}
          </Text>

          <Text style={styles.dateText}>
            Ends: {poll.endsAt.toDate().toLocaleString()}
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  backText: {
    color: Palette.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  backButtonCenter: {
    marginTop: 16,
    backgroundColor: Palette.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  backButtonCenterText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  card: {
    backgroundColor: Palette.card,
    borderRadius: 18,
    padding: 20,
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
  cardTopRow: {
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
  openStatusBadge: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  openStatusText: {
    color: '#047857',
  },
  closedStatusBadge: {
    backgroundColor: '#F4F4F6',
    borderColor: '#ECECEF',
  },
  closedStatusText: {
    color: '#656272',
  },
  upcomingStatusBadge: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  upcomingStatusText: {
    color: '#B45309',
  },
  title: {
    color: Palette.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  description: {
    color: Palette.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  divider: {
    height: 1,
    backgroundColor: '#F2F2F5',
    marginVertical: 18,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.textPrimary,
    marginBottom: 4,
  },
  helperText: {
    fontSize: 12.5,
    color: Palette.textSecondary,
    marginBottom: 16,
  },
  resultsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  infoText: {
    color: Palette.textSecondary,
    fontSize: 13,
  },
  totalVotesContainer: {
    alignItems: 'center',
    paddingVertical: 16,
    backgroundColor: '#F9F9FB',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECECEF',
    marginBottom: 16,
  },
  totalVotesNumber: {
    fontSize: 28,
    fontWeight: '800',
    color: Palette.primary,
  },
  totalVotesLabel: {
    fontSize: 12,
    color: Palette.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  resultItem: {
    marginBottom: 14,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  resultOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: Palette.textPrimary,
  },
  resultCountText: {
    fontSize: 12.5,
    color: Palette.textSecondary,
    fontWeight: '600',
  },
  progressTrack: {
    height: 8,
    backgroundColor: '#ECECEF',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.primary,
    borderRadius: 4,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#ECECEF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  selectedOption: {
    backgroundColor: Palette.primaryLight,
    borderColor: Palette.primary,
  },
  disabledOption: {
    opacity: 0.65,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Palette.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  selectedRadio: {
    borderColor: Palette.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.primary,
  },
  optionText: {
    fontSize: 14,
    color: Palette.textPrimary,
    fontWeight: '500',
    flex: 1,
  },
  selectedOptionText: {
    color: Palette.primary,
    fontWeight: '700',
  },
  notice: {
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#ECECEF',
    borderRadius: 12,
    padding: 12,
    marginVertical: 10,
  },
  noticeText: {
    fontSize: 13,
    color: Palette.textSecondary,
    textAlign: 'center',
  },
  noticeSuccess: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 12,
    marginVertical: 10,
  },
  noticeSuccessText: {
    fontSize: 13,
    color: '#047857',
    textAlign: 'center',
    fontWeight: '600',
  },
  noticeError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginVertical: 10,
  },
  noticeErrorText: {
    fontSize: 13,
    color: '#DC2626',
    textAlign: 'center',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13.5,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    alignSelf: 'center',
  },
  retryButtonText: {
    color: Palette.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  submitButton: {
    marginTop: 14,
    backgroundColor: Palette.primary,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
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
  submitButtonDisabled: {
    opacity: 0.45,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  dateContainer: {
    marginTop: 18,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: '#F2F2F5',
    paddingTop: 14,
  },
  dateText: {
    fontSize: 11.5,
    color: Palette.textMuted,
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});

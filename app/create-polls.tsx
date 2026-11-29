import { router } from 'expo-router';
import { Timestamp } from 'firebase/firestore';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/Colors';
import { auth } from '@/lib/firebase';
import { createPoll } from '@/lib/services/polls';

const DURATIONS = [1, 3, 5, 7];

export default function CreatePollScreen() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [duration, setDuration] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const addOption = () => {
    if (options.length >= 6) return;
    setOptions([...options, '']);
  };

  const removeOption = (index: number) => {
    if (options.length <= 2) return;
    setOptions(options.filter((_, i) => i !== index));
  };

  const updateOption = (index: number, value: string) => {
    setOptions(
      options.map((option, i) => (i === index ? value : option))
    );
  };

  const handleCreatePoll = async () => {
    const user = auth.currentUser;

    if (!user) {
      Alert.alert('Authentication required', 'Please log in again.');
      return;
    }

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const cleanOptions = options.map((option) => option.trim());

    if (!cleanTitle || !cleanDescription) {
      Alert.alert('Missing details', 'Enter a title and description.');
      return;
    }

    if (cleanTitle.length > 150 || cleanDescription.length > 1000) {
      Alert.alert('Too much text', 'Please shorten the title or description.');
      return;
    }

    if (
      cleanOptions.some((option) => !option) ||
      new Set(cleanOptions.map((option) => option.toLowerCase())).size !==
        cleanOptions.length
    ) {
      Alert.alert(
        'Invalid options',
        'Every option must have text and options must be unique.'
      );
      return;
    }

    try {
      setSubmitting(true);

      const now = Date.now();

      // Start voting one minute after creation to avoid clock/rule timing issues.
      const startsAt = Timestamp.fromDate(new Date(now + 60 * 1000));

      const endsAt = Timestamp.fromDate(
        new Date(now + duration * 24 * 60 * 60 * 1000)
      );

      const pollOptions = cleanOptions.map((label, index) => ({
        id: `option-${index + 1}`,
        label,
      }));

      await createPoll({
        title: cleanTitle,
        description: cleanDescription,
        options: pollOptions,
        optionIds: pollOptions.map((option) => option.id),
        createdBy: user.uid,
        status: 'published',
        startsAt,
        endsAt,
      });

      Alert.alert(
        'Poll created',
        'Your campus poll has been published successfully.',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      console.error('Poll creation error:', error);

      Alert.alert(
        'Unable to create poll',
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>‹  Back to polls</Text>
        </Pressable>

        <Text style={styles.heading}>Create a Poll</Text>
        <Text style={styles.subtitle}>
          Ask a question and let your campus community vote.
        </Text>

        <View style={styles.card}>
          <Text style={styles.label}>Poll title *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Which event should we organize?"
            placeholderTextColor="#8F96A3"
            value={title}
            onChangeText={setTitle}
            maxLength={150}
          />
          <Text style={styles.charCounter}>{title.length}/150</Text>

          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Provide context and background details..."
            placeholderTextColor="#8F96A3"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={1000}
            textAlignVertical="top"
          />
          <Text style={styles.charCounter}>{description.length}/1000</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.label}>Voting options *</Text>
            <Text style={styles.counter}>{options.length}/6</Text>
          </View>

          {options.map((option, index) => (
            <View key={index} style={styles.optionRow}>
              <TextInput
                style={[styles.input, styles.optionInput]}
                placeholder={`Option ${index + 1}`}
                placeholderTextColor="#8F96A3"
                value={option}
                onChangeText={(value) => updateOption(index, value)}
                maxLength={100}
              />

              {options.length > 2 && (
                <Pressable
                  style={({ pressed }) => [
                    styles.removeButton,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={() => removeOption(index)}
                >
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              )}
            </View>
          ))}

          {options.length < 6 && (
            <Pressable
              style={({ pressed }) => [
                styles.addButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={addOption}
            >
              <Text style={styles.addButtonText}>+ Add another option</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Voting duration *</Text>
          <Text style={styles.durationHint}>
            Voting will open shortly after creation and close automatically.
          </Text>

          <View style={styles.durationRow}>
            {DURATIONS.map((days) => {
              const isSelected = duration === days;
              return (
                <Pressable
                  key={days}
                  style={[
                    styles.durationButton,
                    isSelected && styles.selectedDuration,
                  ]}
                  onPress={() => setDuration(days)}
                >
                  <Text
                    style={[
                      styles.durationText,
                      isSelected && styles.selectedDurationText,
                    ]}
                  >
                    {days} {days === 1 ? 'day' : 'days'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.submitButton,
            submitting && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={handleCreatePoll}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>Publish Poll</Text>
          )}
        </Pressable>

        <Text style={styles.footerNote}>
          Once published, students can participate during the active voting period.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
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
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: -0.5,
  },
  subtitle: {
    color: Palette.textSecondary,
    fontSize: 13.5,
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 19,
  },
  card: {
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
        shadowOpacity: 0.04,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
      },
      default: {},
    }),
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Palette.textPrimary,
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  charCounter: {
    fontSize: 11,
    color: Palette.textMuted,
    textAlign: 'right',
    marginTop: 4,
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#ECECEF',
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  textArea: {
    height: 110,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  counter: {
    color: Palette.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  optionInput: {
    flex: 1,
  },
  removeButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  removeText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  addButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Palette.primaryLight,
    marginTop: 4,
  },
  addButtonText: {
    color: Palette.primary,
    fontWeight: '700',
    fontSize: 12.5,
  },
  durationHint: {
    fontSize: 12,
    color: Palette.textSecondary,
    marginBottom: 12,
    lineHeight: 17,
  },
  durationRow: {
    flexDirection: 'row',
    gap: 8,
  },
  durationButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: 'center',
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#ECECEF',
  },
  selectedDuration: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  durationText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  selectedDurationText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  submitButton: {
    marginTop: 10,
    backgroundColor: Palette.primary,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: Palette.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.22,
        shadowRadius: 10,
      },
      android: {
        elevation: 3,
      },
      default: {},
    }),
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 12,
    color: Palette.textMuted,
    marginTop: 14,
    lineHeight: 18,
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});

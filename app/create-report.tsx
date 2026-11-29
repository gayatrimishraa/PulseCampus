import { router } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { getBuildings } from '@/lib/services/buildings';
import { createReport } from '@/lib/services/reports';
import type { CampusBuilding, ReportCategory } from '@/types/models';

const categories: {
  label: string;
  value: ReportCategory;
}[] = [
  { label: 'Maintenance', value: 'maintenance' },
  { label: 'Cleanliness', value: 'cleanliness' },
  { label: 'Safety', value: 'safety' },
  { label: 'Facilities', value: 'facilities' },
  { label: 'Other', value: 'other' },
];

export default function CreateReportScreen() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ReportCategory>('maintenance');

  const [buildings, setBuildings] = useState<CampusBuilding[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] =
    useState<string | null>(null);
  const [loadingBuildings, setLoadingBuildings] = useState(true);
  const [buildingError, setBuildingError] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadBuildings() {
      try {
        setLoadingBuildings(true);
        setBuildingError('');

        const result = await getBuildings();

        if (isMounted) {
          setBuildings(result);
        }
      } catch (error) {
        if (isMounted) {
          setBuildingError(
            error instanceof Error
              ? error.message
              : 'Unable to load campus locations.'
          );
        }
      } finally {
        if (isMounted) {
          setLoadingBuildings(false);
        }
      }
    }

    loadBuildings();

    return () => {
      isMounted = false;
    };
  }, []);

  const selectedBuilding = buildings.find(
    (building) => building.id === selectedBuildingId
  );

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert(
        'Missing information',
        'Please enter both a title and a description.'
      );
      return;
    }

    if (title.trim().length < 5) {
      Alert.alert(
        'Title too short',
        'Please enter a more descriptive title.'
      );
      return;
    }

    setSubmitting(true);

    try {
      await createReport({
        title: title.trim(),
        description: description.trim(),
        category,
        buildingId: selectedBuilding?.id ?? null,
        location: selectedBuilding
          ? {
              latitude: selectedBuilding.latitude,
              longitude: selectedBuilding.longitude,
            }
          : null,
        expiresAt: null,
      });

      Alert.alert(
        'Report submitted',
        'Your campus report has been created successfully.',
        [
          {
            text: 'OK',
            onPress: () => router.replace('/(tabs)'),
          },
        ]
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Something went wrong while submitting your report.';

      Alert.alert('Submission failed', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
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
          <Text style={styles.backText}>‹  Back to feed</Text>
        </Pressable>

        <Text style={styles.heading}>Create a Report</Text>
        <Text style={styles.subtitle}>
          Help improve your campus by reporting an issue or maintenance need.
        </Text>

        {/* Issue Details Card */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Issue Details</Text>

          <Text style={styles.label}>Report title *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Broken projector in Room 302"
            placeholderTextColor="#8F96A3"
            value={title}
            onChangeText={setTitle}
            maxLength={100}
          />
          <Text style={styles.charCounter}>{title.length}/100</Text>

          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, styles.descriptionInput]}
            placeholder="Describe the issue, specific location, and impact..."
            placeholderTextColor="#8F96A3"
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            maxLength={1000}
          />
          <Text style={styles.charCounter}>{description.length}/1000</Text>
        </View>

        {/* Category Card */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Category *</Text>
          <Text style={styles.sectionSubtitle}>
            Select the category that best matches this issue.
          </Text>

          <View style={styles.categoryGrid}>
            {categories.map((item) => {
              const selected = category === item.value;

              return (
                <Pressable
                  key={item.value}
                  style={[
                    styles.categoryButton,
                    selected && styles.categoryButtonSelected,
                  ]}
                  onPress={() => setCategory(item.value)}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      selected && styles.categoryTextSelected,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Location Card */}
        <View style={styles.card}>
          <View style={styles.locationHeaderRow}>
            <Text style={styles.cardSectionTitle}>Campus Location</Text>
            <Text style={styles.optionalBadge}>Optional</Text>
          </View>
          <Text style={styles.sectionSubtitle}>
            Select the campus building where the issue was observed.
          </Text>

          {loadingBuildings ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color={Palette.primary} />
              <Text style={styles.loadingText}>Loading campus locations...</Text>
            </View>
          ) : buildingError ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>
                Could not load campus locations.
              </Text>
              <Text style={styles.errorDetail}>{buildingError}</Text>
            </View>
          ) : buildings.length === 0 ? (
            <Text style={styles.emptyLocationText}>
              No campus locations available. You can submit without selecting a
              building.
            </Text>
          ) : (
            <View style={styles.buildingList}>
              {buildings.map((building) => {
                const selected = selectedBuildingId === building.id;

                return (
                  <Pressable
                    key={building.id}
                    style={[
                      styles.buildingButton,
                      selected && styles.buildingButtonSelected,
                    ]}
                    onPress={() =>
                      setSelectedBuildingId(selected ? null : building.id)
                    }
                  >
                    <View style={styles.buildingTextContainer}>
                      <Text
                        style={[
                          styles.buildingName,
                          selected && styles.buildingNameSelected,
                        ]}
                      >
                        {building.name}
                      </Text>

                      <Text style={styles.buildingDescription}>
                        {building.description}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.radioIndicator,
                        selected && styles.radioIndicatorSelected,
                      ]}
                    >
                      {selected && <View style={styles.radioIndicatorInner} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Submit Action */}
        <Pressable
          style={({ pressed }) => [
            styles.submitButton,
            submitting && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>Submit Report</Text>
          )}
        </Pressable>

        <Text style={styles.footerNote}>
          Submitted reports will appear on the Campus Feed for staff and students.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  container: {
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
    fontSize: 13.5,
    color: Palette.textSecondary,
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
  cardSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.textPrimary,
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12.5,
    color: Palette.textSecondary,
    marginBottom: 14,
  },
  locationHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  optionalBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.textMuted,
    backgroundColor: '#F4F4F6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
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
    marginBottom: 12,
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
  descriptionInput: {
    height: 110,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#ECECEF',
  },
  categoryButtonSelected: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  categoryTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  loadingContainer: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: Palette.textSecondary,
  },
  errorContainer: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },
  errorDetail: {
    fontSize: 12,
    color: '#DC2626',
    marginTop: 2,
  },
  emptyLocationText: {
    fontSize: 12.5,
    color: Palette.textSecondary,
    lineHeight: 18,
  },
  buildingList: {
    gap: 8,
  },
  buildingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#ECECEF',
    borderRadius: 14,
    padding: 14,
  },
  buildingButtonSelected: {
    backgroundColor: Palette.primaryLight,
    borderColor: Palette.primary,
  },
  buildingTextContainer: {
    flex: 1,
    marginRight: 10,
  },
  buildingName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Palette.textPrimary,
    marginBottom: 2,
  },
  buildingNameSelected: {
    color: Palette.primary,
  },
  buildingDescription: {
    fontSize: 12,
    color: Palette.textSecondary,
  },
  radioIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Palette.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioIndicatorSelected: {
    borderColor: Palette.primary,
  },
  radioIndicatorInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.primary,
  },
  submitButton: {
    marginTop: 8,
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
  submitButtonText: {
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

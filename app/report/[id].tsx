import { router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useAuth } from '@/context/AuthContext';
import { db } from '@/lib/firebase';
import { updateReport } from '@/lib/services/reports';
import type { CampusReport, ReportCategory } from '@/types/models';

const categories: { label: string; value: ReportCategory }[] = [
  { label: 'Maintenance', value: 'maintenance' },
  { label: 'Cleanliness', value: 'cleanliness' },
  { label: 'Safety', value: 'safety' },
  { label: 'Facilities', value: 'facilities' },
  { label: 'Other', value: 'other' },
];

const statusStyles: Record<
  string,
  { label: string; color: string; bg: string; border: string }
> = {
  open: {
    label: 'Open',
    color: '#B45309',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  in_progress: {
    label: 'In Progress',
    color: '#4F46E5',
    bg: '#EEF2FF',
    border: '#C7D2FE',
  },
  resolved: {
    label: 'Resolved',
    color: '#047857',
    bg: '#ECFDF5',
    border: '#A7F3D0',
  },
  rejected: {
    label: 'Rejected',
    color: '#B91C1C',
    bg: '#FEF2F2',
    border: '#FECACA',
  },
};

function formatDate(timestamp: CampusReport['createdAt']) {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return 'Date unavailable';
  }

  return timestamp.toDate().toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ReportDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [report, setReport] = useState<CampusReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ReportCategory>('maintenance');

  const loadReport = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const reportRef = doc(db, 'reports', id);
      const snapshot = await getDoc(reportRef);

      if (!snapshot.exists()) {
        setReport(null);
        return;
      }

      const data = {
        id: snapshot.id,
        ...snapshot.data(),
      } as CampusReport;

      setReport(data);
      setTitle(data.title);
      setDescription(data.description);
      setCategory(data.category);
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Unable to load this report.'
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const isOwner = report?.createdBy === user?.uid;

  const handleSave = async () => {
    if (!report) return;

    if (!title.trim() || !description.trim()) {
      Alert.alert(
        'Missing information',
        'Title and description cannot be empty.'
      );
      return;
    }

    try {
      setSaving(true);

      await updateReport(report.id, {
        title: title.trim(),
        description: description.trim(),
        category,
        buildingId: report.buildingId,
        location: report.location,
      });

      setReport({
        ...report,
        title: title.trim(),
        description: description.trim(),
        category,
      });

      setEditing(false);
      Alert.alert('Updated', 'Your report has been updated successfully.');
    } catch (error) {
      Alert.alert(
        'Update failed',
        error instanceof Error
          ? error.message
          : 'Unable to update this report.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View
        style={[
          styles.screen,
          styles.center,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
      >
        <ActivityIndicator size="large" color={Palette.primary} />
        <Text style={styles.loadingText}>Loading report details...</Text>
      </View>
    );
  }

  if (!report) {
    return (
      <View
        style={[
          styles.screen,
          styles.center,
          { paddingTop: Math.max(insets.top, 16) },
        ]}
      >
        <Text style={styles.notFoundTitle}>Report Not Found</Text>
        <Text style={styles.muted}>
          This report may have been deleted or is currently unavailable.
        </Text>
        <Pressable
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.back()}
        >
          <Text style={styles.primaryButtonText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const statusMeta = statusStyles[report.status] || {
    label: report.status,
    color: '#656272',
    bg: '#F4F4F6',
    border: '#ECECEF',
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.container,
        { paddingTop: Math.max(insets.top, 16) },
      ]}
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

      <View style={styles.header}>
        <Text style={styles.heading}>Report Details</Text>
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
            {statusMeta.label}
          </Text>
        </View>
      </View>

      {editing ? (
        <View style={styles.card}>
          <Text style={styles.editSectionTitle}>Edit Report</Text>

          <Text style={styles.label}>Title *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            maxLength={100}
            placeholderTextColor="#8F96A3"
          />

          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, styles.descriptionInput]}
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            maxLength={1000}
            placeholderTextColor="#8F96A3"
          />

          <Text style={styles.label}>Category *</Text>
          <View style={styles.categoryList}>
            {categories.map((item) => {
              const selected = category === item.value;
              return (
                <Pressable
                  key={item.value}
                  onPress={() => setCategory(item.value)}
                  style={[
                    styles.categoryButton,
                    selected && styles.categoryButtonSelected,
                  ]}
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

          <View style={styles.actionRow}>
            <Pressable
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => {
                setTitle(report.title);
                setDescription(report.description);
                setCategory(report.category);
                setEditing(false);
              }}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.saveButton,
                saving && styles.disabled,
                pressed && styles.buttonPressed,
              ]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>Save changes</Text>
              )}
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <View style={styles.categoryTag}>
              <Text style={styles.categoryLabel}>
                {(
                  categories.find((item) => item.value === report.category)
                    ?.label ?? report.category
                ).toUpperCase()}
              </Text>
            </View>

            <Text style={styles.title}>{report.title}</Text>
            <Text style={styles.description}>{report.description}</Text>

            <View style={styles.divider} />

            <View style={styles.metaRow}>
              <View style={styles.metaBlock}>
                <Text style={styles.metaLabel}>REPORTED ON</Text>
                <Text style={styles.metaValue}>
                  {formatDate(report.createdAt)}
                </Text>
              </View>

              <View style={styles.metaBlock}>
                <Text style={styles.metaLabel}>STATUS</Text>
                <Text
                  style={[styles.metaValue, { color: statusMeta.color }]}
                >
                  {statusMeta.label}
                </Text>
              </View>
            </View>

            {report.buildingId ? (
              <View style={styles.buildingBlock}>
                <Text style={styles.metaLabel}>CAMPUS BUILDING</Text>
                <Text style={styles.metaValue}>{report.buildingId}</Text>
              </View>
            ) : null}
          </View>

          {isOwner && (
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => setEditing(true)}
            >
              <Text style={styles.primaryButtonText}>Edit my report</Text>
            </Pressable>
          )}
        </>
      )}
    </ScrollView>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: Palette.textSecondary,
    fontSize: 13.5,
  },
  notFoundTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.textPrimary,
    marginBottom: 8,
  },
  muted: {
    color: Palette.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  backButton: {
    marginBottom: 10,
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  backText: {
    color: Palette.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: -0.5,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  card: {
    backgroundColor: Palette.card,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.cardBorder,
    marginBottom: 18,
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
  categoryTag: {
    backgroundColor: Palette.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  categoryLabel: {
    color: Palette.primary,
    fontWeight: '700',
    fontSize: 10.5,
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  description: {
    fontSize: 14,
    color: Palette.textSecondary,
    lineHeight: 22,
  },
  divider: {
    height: 1,
    backgroundColor: '#F2F2F5',
    marginVertical: 18,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  metaBlock: {
    flex: 1,
  },
  buildingBlock: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F2F2F5',
  },
  metaLabel: {
    color: Palette.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  metaValue: {
    color: Palette.textPrimary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  editSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.textPrimary,
    marginBottom: 14,
  },
  label: {
    color: Palette.textPrimary,
    fontWeight: '700',
    fontSize: 12.5,
    marginBottom: 8,
    marginTop: 14,
  },
  input: {
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#ECECEF',
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 12,
    color: Palette.textPrimary,
    fontSize: 14,
  },
  descriptionInput: {
    minHeight: 120,
  },
  categoryList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  categoryButton: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#ECECEF',
    borderRadius: 999,
    backgroundColor: '#F9F9FB',
  },
  categoryButtonSelected: {
    borderColor: Palette.primary,
    backgroundColor: Palette.primary,
  },
  categoryText: {
    color: Palette.textSecondary,
    fontWeight: '600',
    fontSize: 12.5,
  },
  categoryTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#F2F2F5',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  cancelText: {
    color: Palette.textSecondary,
    fontWeight: '700',
    fontSize: 14,
  },
  saveButton: {
    flex: 1,
    backgroundColor: Palette.primary,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: 0.2,
  },
  primaryButton: {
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
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14.5,
    letterSpacing: 0.2,
  },
  disabled: {
    opacity: 0.6,
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});

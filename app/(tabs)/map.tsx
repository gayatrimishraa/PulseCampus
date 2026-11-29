import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Callout, Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/Colors';
import { getBuildings } from '@/lib/services/buildings';
import { subscribeToReports } from '@/lib/services/reports';
import type { CampusBuilding, CampusReport } from '@/types/models';

const CAMPUS_REGION = {
  latitude: 12.923,
  longitude: 77.5,
  latitudeDelta: 0.004,
  longitudeDelta: 0.004,
};

function formatStatus(status: string) {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function CampusMapScreen() {
  const insets = useSafeAreaInsets();
  const [buildings, setBuildings] = useState<CampusBuilding[]>([]);
  const [reports, setReports] = useState<CampusReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function loadBuildings() {
      try {
        const result = await getBuildings();

        if (mounted) {
          setBuildings(result);
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load campus buildings.'
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadBuildings();

    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeToReports(
        (updatedReports) => {
          if (mounted) {
            setReports(updatedReports);
          }
        },
        (subscriptionError) => {
          if (mounted) {
            setError(subscriptionError.message);
          }
        }
      );
    } catch (err) {
      if (mounted) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load campus reports.'
        );
      }
    }

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, []);

  // Use the report's own coordinates when available.
  // Older reports can fall back to their selected building's coordinates.
  const reportMarkers = useMemo(() => {
    return reports
      .map((report) => {
        const building = buildings.find(
          (item) => item.id === report.buildingId
        );

        const latitude = report.location?.latitude ?? building?.latitude;

        const longitude = report.location?.longitude ?? building?.longitude;

        if (
          typeof latitude !== 'number' ||
          typeof longitude !== 'number' ||
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude)
        ) {
          return null;
        }

        return {
          report,
          latitude,
          longitude,
        };
      })
      .filter(
        (
          item
        ): item is {
          report: CampusReport;
          latitude: number;
          longitude: number;
        } => item !== null
      );
  }, [reports, buildings]);

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.heading}>Campus Map</Text>
          <Text style={styles.subtitle}>
            Explore RV University and campus reports
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.reportButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.push('/create-report')}
        >
          <Text style={styles.reportButtonText}>+ Report</Text>
        </Pressable>
      </View>

      {/* Map Legend */}
      <View style={styles.legendContainer}>
        <View style={styles.legendItem}>
          <View style={styles.buildingDot} />
          <Text style={styles.legendText}>Buildings</Text>
        </View>

        <View style={styles.legendItem}>
          <View style={styles.reportDot} />
          <Text style={styles.legendText}>Reports</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Palette.primary} />
          <Text style={styles.loadingText}>Loading campus map...</Text>
        </View>
      ) : (
        <>
          <MapView
            style={styles.map}
            initialRegion={CAMPUS_REGION}
            mapType="standard"
            showsCompass
            showsScale
            toolbarEnabled
          >
            {buildings.map((building) => {
              if (
                !Number.isFinite(building.latitude) ||
                !Number.isFinite(building.longitude)
              ) {
                return null;
              }

              return (
                <Marker
                  key={`building-${building.id}`}
                  coordinate={{
                    latitude: building.latitude,
                    longitude: building.longitude,
                  }}
                  pinColor={Palette.primary}
                  title={building.name}
                  description={building.description}
                >
                  <Callout>
                    <View style={styles.callout}>
                      <Text style={styles.calloutTitle}>{building.name}</Text>
                      <Text style={styles.calloutDescription}>
                        {building.description}
                      </Text>
                      <Text style={styles.calloutType}>Campus building</Text>
                    </View>
                  </Callout>
                </Marker>
              );
            })}

            {reportMarkers.map(({ report, latitude, longitude }) => (
              <Marker
                key={`report-${report.id}`}
                coordinate={{ latitude, longitude }}
                pinColor="#B45309"
                title={report.title}
                description={formatStatus(report.status)}
              >
                <Callout
                  onPress={() =>
                    router.push({
                      pathname: '/report/[id]',
                      params: { id: report.id },
                    })
                  }
                >
                  <View style={styles.callout}>
                    <Text style={styles.calloutTitle}>{report.title}</Text>
                    <Text style={styles.calloutDescription}>
                      {report.description}
                    </Text>
                    <Text style={styles.calloutLink}>
                      {formatStatus(report.status)} · Tap to view details →
                    </Text>
                  </View>
                </Callout>
              </Marker>
            ))}
          </MapView>

          <View style={styles.mapFooter}>
            <Text style={styles.footerText}>
              {buildings.length} buildings · {reportMarkers.length} mapped reports
            </Text>
            {error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : (
              <Text style={styles.footerHint}>
                Tap any marker to view details.
              </Text>
            )}
          </View>
        </>
      )}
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
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleContainer: {
    flex: 1,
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
  reportButton: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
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
  reportButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.2,
  },
  legendContainer: {
    flexDirection: 'row',
    gap: 18,
    paddingHorizontal: 20,
    paddingBottom: 12,
    alignItems: 'center',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Palette.card,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.cardBorder,
  },
  buildingDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: Palette.primary,
  },
  reportDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#B45309',
  },
  legendText: {
    color: Palette.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  map: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: Palette.textSecondary,
    fontSize: 13.5,
  },
  mapFooter: {
    backgroundColor: Palette.card,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: Palette.cardBorder,
    ...Platform.select({
      ios: {
        shadowColor: '#2C072A',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
      default: {},
    }),
  },
  footerText: {
    fontSize: 13,
    color: Palette.textPrimary,
    fontWeight: '700',
  },
  footerHint: {
    fontSize: 12,
    color: Palette.textMuted,
    marginTop: 3,
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    marginTop: 3,
  },
  callout: {
    width: 220,
    padding: 6,
  },
  calloutTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.textPrimary,
    marginBottom: 4,
  },
  calloutDescription: {
    fontSize: 12,
    color: Palette.textSecondary,
    lineHeight: 17,
  },
  calloutType: {
    fontSize: 11,
    color: Palette.primary,
    fontWeight: '700',
    marginTop: 6,
  },
  calloutLink: {
    fontSize: 11,
    color: Palette.primary,
    fontWeight: '700',
    marginTop: 6,
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});

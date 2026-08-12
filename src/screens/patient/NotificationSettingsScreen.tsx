// src/screens/patient/NotificationSettingsScreen.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Switch,
  StyleSheet,
  ScrollView,
  Platform,
  StatusBar,
  TouchableOpacity,
  Animated,
  Easing,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
// @ts-ignore — useTheme type import issue
import { useTheme } from '../../context/ThemeContext';
// @ts-ignore — useAuth type import issue
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase/config';
import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp,
  collection,
  query,
  where,
  limit,
} from 'firebase/firestore';

const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

const noShadow = {
  shadowColor: 'transparent',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0,
  shadowRadius: 0,
  elevation: 0,
} as const;

const safeColor = (value: any, fallback: string) =>
  typeof value === 'string' && value.trim() ? value : fallback;

interface NotifPrefs {
  appointments: boolean;
  reminders: boolean;
  remindersTime: number;
  doctorMessages: boolean;
  healthTips: boolean;
  labResults: boolean;
  promotions: boolean;
  appUpdates: boolean;
  quietHoursOn: boolean;
  quietFrom: string;
  quietTo: string;
}

const DEFAULTS: NotifPrefs = {
  appointments: true,
  reminders: true,
  remindersTime: 60,
  doctorMessages: true,
  healthTips: true,
  labResults: true,
  promotions: false,
  appUpdates: true,
  quietHoursOn: false,
  quietFrom: '22:00',
  quietTo: '07:00',
};

interface RecentNotif {
  id: string;
  title: string;
  body: string;
  type: string;
  createdAt: any;
  read: boolean;
}

const ToggleRow: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (v: boolean) => void;
  colors: any;
  isFirst?: boolean;
  isLast?: boolean;
  badge?: string;
  badgeColor?: string;
  children?: React.ReactNode;
}> = ({
  icon,
  iconColor,
  title,
  subtitle,
  value,
  onChange,
  colors,
  isFirst,
  isLast,
  badge,
  badgeColor,
  children,
}) => {
  const bgA = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(bgA, {
      toValue: value ? 1 : 0,
      duration: 240,
      useNativeDriver: false,
    }).start();
  }, [value, bgA]);

  // @ts-ignore — colors.card may not exist in theme type
  const surface = safeColor(colors.card ?? colors.surface, '#FFFFFF');

  const bg = bgA.interpolate({
    inputRange: [0, 1],
    outputRange: [surface, `${iconColor}08`],
  });

  return (
    <>
      <Animated.View
        style={[
          TR.row,
          noShadow,
          { backgroundColor: bg },
          isFirst && TR.firstRow,
          isLast && !children && TR.lastRow,
        ]}
      >
        <View
          style={[
            TR.iconWrap,
            noShadow,
            {
              backgroundColor: value
                ? `${iconColor}1C`
                : `${safeColor(colors.border, '#E5E7EB')}80`,
            },
          ]}
        >
          <Ionicons
            name={icon}
            size={18}
            // @ts-ignore — colors.textTertiary may not exist
            color={value ? iconColor : safeColor(colors.textTertiary, '#9CA3AF')}
          />
        </View>

        <View style={{ flex: 1 }}>
          <View style={TR.titleRow}>
            {/* @ts-ignore — colors.text may not exist */}
            <Text style={[TR.title, { color: safeColor(colors.text, '#111827') }]}>{title}</Text>
            {badge ? (
              <View
                style={[
                  TR.badge,
                  noShadow,
                  { backgroundColor: `${badgeColor ?? iconColor}1C` },
                ]}
              >
                <Text style={[TR.badgeTxt, { color: badgeColor ?? iconColor }]}>{badge}</Text>
              </View>
            ) : null}
          </View>

          {/* @ts-ignore — colors.textTertiary may not exist */}
          <Text style={[TR.sub, { color: safeColor(colors.textTertiary, '#9CA3AF') }]}>
            {subtitle}
          </Text>
        </View>

        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{
            // @ts-ignore — colors.border may not exist
            false: safeColor(colors.border, '#E5E7EB'),
            true: iconColor,
          }}
          thumbColor="#FFFFFF"
          // @ts-ignore — colors.border may not exist
          ios_backgroundColor={safeColor(colors.border, '#E5E7EB')}
        />
      </Animated.View>

      {children ? (
        <View
          style={[
            TR.childWrap,
            noShadow,
            {
              backgroundColor: `${iconColor}05`,
              // @ts-ignore — colors.border may not exist
              borderColor: safeColor(colors.border, '#E5E7EB'),
            },
            isLast && TR.lastRow,
          ]}
        >
          {children}
        </View>
      ) : null}

      {!isLast && (
        <View
          style={[
            TR.sep,
            {
              // @ts-ignore — colors.border may not exist
              backgroundColor: safeColor(colors.border, '#E5E7EB'),
              marginLeft: 70,
            },
          ]}
        />
      )}
    </>
  );
};

const TR = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  firstRow: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  lastRow: {
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginRight: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  sub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 7,
  },
  badgeTxt: {
    fontSize: 9,
    fontWeight: '900',
  },
  childWrap: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 0,
  },
  sep: {
    height: StyleSheet.hairlineWidth,
  },
});

const SecLabel: React.FC<{
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  colors: any;
}> = ({ title, icon, colors }) => (
  <View style={SL.row}>
    {/* @ts-ignore — colors.primary may not exist */}
    <Ionicons name={icon} size={12} color={safeColor(colors.primary, '#6366F1')} />
    {/* @ts-ignore — colors.textTertiary may not exist */}
    <Text style={[SL.txt, { color: safeColor(colors.textTertiary, '#9CA3AF') }]}>{title}</Text>
  </View>
);

const SL = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 8,
    marginLeft: 2,
  },
  txt: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    marginLeft: 7,
  },
});

const Group: React.FC<{ children: React.ReactNode; colors: any }> = ({ children, colors }) => (
  <View
    style={[
      {
        borderRadius: 18,
        overflow: 'hidden',
        borderWidth: StyleSheet.hairlineWidth,
        // @ts-ignore — colors.border may not exist
        borderColor: safeColor(colors.border, '#E5E7EB'),
      },
      noShadow,
    ]}
  >
    {children}
  </View>
);

const TimeChips: React.FC<{
  value: number;
  onChange: (v: number) => void;
  color: string;
  colors: any;
}> = ({ value, onChange, color, colors }) => {
  const OPTIONS = [
    { label: '15 min', val: 15 },
    { label: '30 min', val: 30 },
    { label: '1 hour', val: 60 },
    { label: '2 hours', val: 120 },
  ];

  return (
    <View style={{ paddingTop: 6 }}>
      {/* @ts-ignore — colors.textTertiary may not exist */}
      <Text style={[TC.label, { color: safeColor(colors.textTertiary, '#9CA3AF') }]}>
        REMIND ME BEFORE
      </Text>

      <View style={TC.row}>
        {OPTIONS.map((o) => (
          <TouchableOpacity
            key={o.val}
            onPress={() => onChange(o.val)}
            activeOpacity={0.8}
            style={[
              TC.chip,
              {
                backgroundColor: value === o.val ? color : 'transparent',
                borderColor:
                  value === o.val
                    ? color
                    // @ts-ignore — colors.border may not exist
                    : safeColor(colors.border, '#E5E7EB'),
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                // @ts-ignore — colors.textSecondary may not exist
                color: value === o.val ? '#FFF' : safeColor(colors.textSecondary, '#6B7280'),
              }}
            >
              {o.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const TC = StyleSheet.create({
  label: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    marginRight: 8,
    marginBottom: 8,
  },
});

const TYPE_META: Record<
  string,
  { icon: keyof typeof Ionicons.glyphMap; color: string }
> = {
  appointment: { icon: 'calendar', color: '#6366F1' },
  reminder: { icon: 'alarm-outline', color: '#F59E0B' },
  message: { icon: 'chatbubble-ellipses', color: '#10B981' },
  lab: { icon: 'flask', color: '#EF4444' },
  health_tip: { icon: 'heart', color: '#EC4899' },
  promo: { icon: 'pricetag', color: '#8B5CF6' },
  system: { icon: 'information-circle', color: '#06B6D4' },
};

const RecentCard: React.FC<{ n: RecentNotif; colors: any }> = ({ n, colors }) => {
  const meta = TYPE_META[n.type] ?? TYPE_META.system;
  const fadeA = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeA, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [fadeA]);

  return (
    <Animated.View
      style={[
        RC.card,
        noShadow,
        {
          backgroundColor: n.read
            // @ts-ignore — colors.card may not exist
            ? safeColor(colors.card ?? colors.surface, '#FFFFFF')
            : `${meta.color}0C`,
          borderColor: n.read
            // @ts-ignore — colors.border may not exist
            ? safeColor(colors.border, '#E5E7EB')
            : `${meta.color}45`,
          opacity: fadeA,
        },
      ]}
    >
      <View style={[RC.iconWrap, noShadow, { backgroundColor: `${meta.color}18` }]}>
        <Ionicons name={meta.icon} size={16} color={meta.color} />
      </View>

      <View style={{ flex: 1 }}>
        <Text
          // @ts-ignore — colors.text may not exist
          style={{ color: safeColor(colors.text, '#111827'), fontSize: 13, fontWeight: '700' }}
          numberOfLines={1}
        >
          {n.title}
        </Text>
        <Text
          style={{
            // @ts-ignore — colors.textSecondary may not exist
            color: safeColor(colors.textSecondary, '#6B7280'),
            fontSize: 11.5,
            marginTop: 2,
            lineHeight: 16,
          }}
          numberOfLines={2}
        >
          {n.body}
        </Text>
      </View>

      {!n.read && <View style={[RC.unreadDot, { backgroundColor: meta.color }]} />}
    </Animated.View>
  );
};

const RC = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 8,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginRight: 10,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 4,
    flexShrink: 0,
  },
});

export const NotificationSettingsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  // @ts-ignore — useTheme may return any
  const themeCtx = useTheme() as any;
  // @ts-ignore — useAuth may return any
  const authCtx = useAuth() as any;

  const rawColors = themeCtx?.colors ?? themeCtx ?? {};
  const user = authCtx?.user ?? authCtx;

  const colors = {
    primary: safeColor(rawColors.primary, '#6366F1'),
    primaryDark: safeColor(rawColors.primaryDark, '#4F46E5'),
    background: safeColor(rawColors.background, '#F8FAFC'),
    surface: safeColor(rawColors.surface, '#FFFFFF'),
    card: safeColor(rawColors.card, '#FFFFFF'),
    border: safeColor(rawColors.border, '#E5E7EB'),
    text: safeColor(rawColors.text, '#111827'),
    textSecondary: safeColor(rawColors.textSecondary, '#6B7280'),
    textTertiary: safeColor(rawColors.textTertiary, '#9CA3AF'),
  };

  const primary = colors.primary;

  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULTS);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState<RecentNotif[]>([]);
  const [saving, setSaving] = useState(false);

  const fadeA = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(22)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;
  const pulseA = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(slideA, {
        toValue: 0,
        tension: 60,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.spring(hScale, {
        toValue: 1,
        tension: 60,
        friction: 9,
        useNativeDriver: true,
      }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, {
          toValue: 1.22,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulseA, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [fadeA, slideA, hScale, pulseA]);

  useEffect(() => {
    if (!user?.uid) return;

    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        const data = snap.data();
        if (snap.exists() && data?.notifPrefs) {
          setPrefs((prev) => ({ ...prev, ...data.notifPrefs }));
        }
      },
      (err) => console.warn('NotifPrefs:', err.message)
    );

    return unsub;
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;

    const unsub = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('userId', '==', user.uid),
        where('read', '==', false),
        limit(50)
      ),
      (snap) => setUnreadCount(snap.size),
      (err) => console.warn('UnreadCount:', err.message)
    );

    return unsub;
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;

    const unsub = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('userId', '==', user.uid),
        limit(10)
      ),
      (snap) => {
        const list: RecentNotif[] = snap.docs.map((d) => ({
          id: d.id,
          title: String(d.data().title ?? ''),
          body: String(d.data().body ?? ''),
          type: String(d.data().type ?? 'system'),
          createdAt: d.data().createdAt,
          read: Boolean(d.data().read ?? true),
        }));

        list.sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() ?? a.createdAt?.seconds ?? 0;
          const tb = b.createdAt?.toMillis?.() ?? b.createdAt?.seconds ?? 0;
          return tb - ta;
        });

        setRecentNotifs(list.slice(0, 5));
      },
      (err) => console.warn('RecentNotifs:', err.message)
    );

    return unsub;
  }, [user?.uid]);

  const savePref = useCallback(
    async (update: Partial<NotifPrefs>) => {
      if (!user?.uid) return;

      const merged = { ...prefs, ...update };
      setPrefs(merged);
      setSaving(true);

      try {
        await setDoc(
          doc(db, 'users', user.uid),
          {
            notifPrefs: merged,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (e: any) {
        Alert.alert('Error', e?.message ?? 'Could not save preferences.');
      } finally {
        setSaving(false);
      }
    },
    [prefs, user?.uid]
  );

  const markAllRead = async () => {
    if (!user?.uid || unreadCount === 0) return;

    try {
      await Promise.all(
        recentNotifs
          .filter((n) => !n.read)
          .map((n) =>
            setDoc(doc(db, 'notifications', n.id), { read: true }, { merge: true })
          )
      );
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not mark notifications as read.');
    }
  };

  const activeCount = Object.entries(prefs).filter(
    ([k, v]) => typeof v === 'boolean' && v && k !== 'quietHoursOn'
  ).length;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <Animated.View style={[S.hdrWrap, noShadow, { transform: [{ scale: hScale }] }]}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          <View style={S.navRow}>
            <TouchableOpacity
              style={[S.navBtn, noShadow]}
              onPress={() => navigation.goBack()}
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>

            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={S.navTitle}>Notifications</Text>
            </View>

            <View
              style={[
                S.navBtn,
                noShadow,
                {
                  backgroundColor: saving ? 'rgba(255,255,255,0.22)' : 'transparent',
                  borderColor: saving ? 'rgba(255,255,255,0.3)' : 'transparent',
                },
              ]}
            >
              {saving ? <Ionicons name="sync-outline" size={18} color="#FFF" /> : null}
            </View>
          </View>

          <View style={[S.statsStrip, noShadow]}>
            <View style={S.statItem}>
              <Animated.View
                style={[
                  S.statIconWrap,
                  noShadow,
                  {
                    backgroundColor:
                      unreadCount > 0 ? '#4ADE8028' : 'rgba(255,255,255,0.14)',
                    transform: unreadCount > 0 ? [{ scale: pulseA }] : [{ scale: 1 }],
                  },
                ]}
              >
                <Ionicons
                  name="notifications"
                  size={16}
                  color={unreadCount > 0 ? '#4ADE80' : '#FFF'}
                />
              </Animated.View>

              <View>
                <Text style={S.statVal}>{unreadCount}</Text>
                <Text style={S.statLbl}>Unread</Text>
              </View>
            </View>

            <View style={S.statDivider} />

            <View style={S.statItem}>
              <View style={[S.statIconWrap, noShadow, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
                <Ionicons name="checkmark-circle" size={16} color="#FFF" />
              </View>
              <View>
                <Text style={S.statVal}>{activeCount}</Text>
                <Text style={S.statLbl}>Active</Text>
              </View>
            </View>

            <View style={S.statDivider} />

            <View style={S.statItem}>
              <View
                style={[
                  S.statIconWrap,
                  noShadow,
                  {
                    backgroundColor: prefs.quietHoursOn
                      ? '#8B5CF628'
                      : 'rgba(255,255,255,0.14)',
                  },
                ]}
              >
                <Ionicons
                  name="moon"
                  size={16}
                  color={prefs.quietHoursOn ? '#C4B5FD' : '#FFF'}
                />
              </View>
              <View>
                <Text style={S.statVal}>{prefs.quietHoursOn ? 'On' : 'Off'}</Text>
                <Text style={S.statLbl}>Quiet</Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.ScrollView
        style={{ opacity: fadeA, transform: [{ translateY: slideA }] }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        <SecLabel title="APPOINTMENTS" icon="calendar-outline" colors={colors} />
        <Group colors={colors}>
          <ToggleRow
            icon="calendar"
            iconColor="#6366F1"
            title="Appointment Alerts"
            subtitle="Booking confirmations, changes and cancellations"
            value={prefs.appointments}
            onChange={(v) => savePref({ appointments: v })}
            colors={colors}
            isFirst
          />

          <ToggleRow
            icon="alarm-outline"
            iconColor="#F59E0B"
            title="Appointment Reminders"
            subtitle="Get notified before your upcoming appointments"
            value={prefs.reminders}
            onChange={(v) => savePref({ reminders: v })}
            colors={colors}
            isLast={!prefs.reminders}
          >
            {prefs.reminders ? (
              <TimeChips
                value={prefs.remindersTime}
                onChange={(v) => savePref({ remindersTime: v })}
                color="#F59E0B"
                colors={colors}
              />
            ) : null}
          </ToggleRow>
        </Group>

        <SecLabel title="MEDICAL ALERTS" icon="medkit-outline" colors={colors} />
        <Group colors={colors}>
          <ToggleRow
            icon="chatbubble-ellipses"
            iconColor="#10B981"
            title="Doctor Messages"
            subtitle="Get notified instantly when your doctor sends a message"
            badge="NEW"
            badgeColor="#10B981"
            value={prefs.doctorMessages}
            onChange={(v) => savePref({ doctorMessages: v })}
            colors={colors}
            isFirst
          />

          <ToggleRow
            icon="flask"
            iconColor="#EF4444"
            title="Lab Result Alerts"
            subtitle="Instant alert when your test or lab results are ready"
            badge="NEW"
            badgeColor="#EF4444"
            value={prefs.labResults}
            onChange={(v) => savePref({ labResults: v })}
            colors={colors}
          />

          <ToggleRow
            icon="heart"
            iconColor="#EC4899"
            title="Weekly Health Tips"
            subtitle="Personalised health advice from ShifaConnect doctors"
            value={prefs.healthTips}
            onChange={(v) => savePref({ healthTips: v })}
            colors={colors}
            isLast
          />
        </Group>

        <SecLabel title="GENERAL" icon="settings-outline" colors={colors} />
        <Group colors={colors}>
          <ToggleRow
            icon="pricetag-outline"
            iconColor="#8B5CF6"
            title="Promotions and Offers"
            subtitle="Exclusive deals, discounts and seasonal health offers"
            value={prefs.promotions}
            onChange={(v) => savePref({ promotions: v })}
            colors={colors}
            isFirst
          />

          <ToggleRow
            icon="refresh-circle-outline"
            iconColor="#06B6D4"
            title="App Updates"
            subtitle="New features, improvements and ShifaConnect news"
            value={prefs.appUpdates}
            onChange={(v) => savePref({ appUpdates: v })}
            colors={colors}
            isLast
          />
        </Group>

        <SecLabel title="QUIET HOURS" icon="moon-outline" colors={colors} />
        <Group colors={colors}>
          <ToggleRow
            icon="moon"
            iconColor="#8B5CF6"
            title="Quiet Hours"
            subtitle={
              prefs.quietHoursOn
                ? `Notifications paused from ${prefs.quietFrom} to ${prefs.quietTo}`
                : 'Pause all notifications during sleep hours'
            }
            value={prefs.quietHoursOn}
            onChange={(v) => savePref({ quietHoursOn: v })}
            colors={colors}
            isFirst
            isLast={!prefs.quietHoursOn}
          >
            {prefs.quietHoursOn ? (
              <View style={{ paddingTop: 6 }}>
                {[
                  {
                    label: 'SILENT FROM',
                    key: 'quietFrom' as const,
                    val: prefs.quietFrom,
                    opts: ['20:00', '21:00', '22:00', '23:00'],
                  },
                  {
                    label: 'SILENT UNTIL',
                    key: 'quietTo' as const,
                    val: prefs.quietTo,
                    opts: ['05:00', '06:00', '07:00', '08:00'],
                  },
                ].map((row) => (
                  <View key={row.key} style={{ marginBottom: 14 }}>
                    <Text
                      style={{
                        // @ts-ignore — colors.textTertiary may not exist
                        color: colors.textTertiary,
                        fontSize: 10,
                        fontWeight: '800',
                        letterSpacing: 0.8,
                        marginBottom: 8,
                      }}
                    >
                      {row.label}
                    </Text>

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                      {row.opts.map((opt) => (
                        <TouchableOpacity
                          key={opt}
                          onPress={() => savePref({ [row.key]: opt } as Partial<NotifPrefs>)}
                          activeOpacity={0.8}
                          style={[
                            {
                              paddingHorizontal: 13,
                              paddingVertical: 8,
                              borderRadius: 11,
                              borderWidth: 1.5,
                              backgroundColor: row.val === opt ? '#8B5CF6' : 'transparent',
                              borderColor:
                                row.val === opt
                                  ? '#8B5CF6'
                                  // @ts-ignore — colors.border may not exist
                                  : safeColor(colors.border, '#E5E7EB'),
                              marginRight: 8,
                              marginBottom: 8,
                            },
                            noShadow,
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '700',
                              color:
                                row.val === opt
                                  ? '#FFF'
                                  // @ts-ignore — colors.textSecondary may not exist
                                  : safeColor(colors.textSecondary, '#6B7280'),
                            }}
                          >
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </ToggleRow>
        </Group>

        {recentNotifs.length > 0 ? (
          <>
            <View style={S.recentHead}>
              <View style={S.recentLeft}>
                <Ionicons name="time-outline" size={12} color={primary} />
                <Text style={[S.recentTitle, { color: colors.textTertiary }]}>
                  RECENT NOTIFICATIONS
                </Text>
              </View>

              {unreadCount > 0 ? (
                <TouchableOpacity onPress={markAllRead} activeOpacity={0.8}>
                  <Text style={{ color: primary, fontSize: 12, fontWeight: '700' }}>
                    Mark all read
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {recentNotifs.map((n) => (
              <RecentCard key={n.id} n={n} colors={colors} />
            ))}
          </>
        ) : null}
      </Animated.ScrollView>
    </View>
  );
};

const S = StyleSheet.create({
  root: {
    flex: 1,
  },
  hdrWrap: {
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
  },
  hdr: {
    paddingTop: STATUS_H + 10,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  glow1: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.07)',
    top: -70,
    right: -50,
  },
  glow2: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255,255,255,0.05)',
    bottom: -40,
    left: -30,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  navTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '900',
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  statVal: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
  },
  statLbl: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    fontWeight: '600',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  recentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 10,
  },
  recentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recentTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    marginLeft: 7,
  },
});

export default NotificationSettingsScreen;
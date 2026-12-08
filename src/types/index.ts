export type PrayerName = 'FAJR' | 'SUNRISE' | 'DHUHR' | 'ASR' | 'MAGHRIB' | 'ISHA';

export interface PrayerTypeInfo {
  name: PrayerName;
  arabicName: string;
  englishName: string;
  isFard: boolean;
}

export const PRAYER_DEFINITIONS: Record<PrayerName, PrayerTypeInfo> = {
  FAJR: { name: 'FAJR', arabicName: 'الفجر', englishName: 'Fajr', isFard: true },
  SUNRISE: { name: 'SUNRISE', arabicName: 'الشروق', englishName: 'Sunrise', isFard: false },
  DHUHR: { name: 'DHUHR', arabicName: 'الظهر', englishName: 'Dhuhr', isFard: true },
  ASR: { name: 'ASR', arabicName: 'العصر', englishName: 'Asr', isFard: true },
  MAGHRIB: { name: 'MAGHRIB', arabicName: 'المغرب', englishName: 'Maghrib', isFard: true },
  ISHA: { name: 'ISHA', arabicName: 'العشاء', englishName: 'Isha', isFard: true },
};

export interface PrayerTime {
  type: PrayerName;
  arabicName: string;
  englishName?: string;
  timestamp: number;
  timeFormatted: string;
  isCurrent: boolean;
  isNext: boolean;
  isCompleted: boolean;
}

export interface CityLocation {
  cityNameAr: string;
  cityNameEn: string;
  countryNameAr: string;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number;
  defaultMethod: number;
}

export interface PrayerSpiritualDetail {
  prayerType: PrayerName;
  quranVerse: string;
  quranSurah: string;
  hadith: string;
  spiritualTip: string;
  virtue: string;
}

export interface MissedReason {
  id: string;
  title: string;
  iconEmoji: string;
  guidanceTitle: string;
  guidanceText: string;
  scripture: string;
  actionHint: string;
}

export interface ZikrCategory {
  id: string;
  title: string;
  icon: string;
  description: string;
}

export interface ZikrItem {
  id: number;
  text: string;
  targetCount: number;
  currentCount: number;
  virtue: string;
  source: string;
  category: string;
  isCustom?: boolean;
}

export interface VoluntarySunnahItem {
  id: string;
  titleAr: string;
  rakatsText: string;
  virtueAr: string;
  iconEmoji: string;
}

export type PrayerLogStatusType = 'pending' | 'on_time' | 'late' | 'excused' | 'missed';

export interface LegitimateExcuse {
  id: string;
  titleAr: string;
  iconEmoji: string;
  descriptionAr: string;
  fiqhRule: string;
}

export interface DailyPrayerRecord {
  dateStr: string; // yyyy-MM-dd
  prayerStatuses: Record<string, PrayerLogStatusType>;
  prayerExcuses: Record<string, string>;
  prayerNotes: Record<string, string>;
  morningAzkarDone: boolean;
  eveningAzkarDone: boolean;
  sleepAzkarDone: boolean;
  afterPrayerAzkarDone: boolean;
  dailyReflection: string;
  voluntarySunnahDone: Record<string, boolean>;
  quranWirdPagesRead: number;
  quranWirdTargetPages: number;
  quranWirdTargetType: 'pages' | 'ayahs' | 'ajzaa';
  quranWirdTargetAyahs: number;
  quranWirdAyahsRead: number;
  quranWirdSurah: string;
  quranWirdAyah: number;
  quranWirdCompleted: boolean;
}

export interface TrackerSummaryStats {
  totalTrackedDays: number;
  onTimeCount: number;
  lateCount: number;
  excusedCount: number;
  missedCount: number;
  totalPrayersLogged: number;
  onTimePercentage: number;
  azkarStreakDays: number;
  completedAzkarCount: number;
  totalSunnahCount: number;
  totalQuranPagesRead: number;
}

export interface DailyRatingResult {
  fardPoints: number;
  starCount: number;
  isSixthStarUnlocked: boolean;
  isSeventhStarUnlocked: boolean;
  sunnahPoints: number;
  azkarPoints: number;
  quranPoints: number;
  voluntaryPoints: number;
  totalPoints: number;
  feedbackTitle: string;
  feedbackDescription: string;
}

export interface QuranSurahMeta {
  number: number;
  nameAr: string;
  nameEn: string;
  type: string;
  versesCount: number;
  startPage: number;
}

export interface QuranAyahData {
  s: number;        // surah number
  sName: string;    // surah name
  sType: string;    // Makki / Madani
  sCount: number;   // total ayahs in surah
  a: number;        // ayah number
  t: string;        // text
  j: number;        // juz
  h: number;        // hizb
  r?: number;       // rub_el_hizb_number
  sajda?: boolean;
}

export type HaqqAllahTabType = 'home' | 'prayers' | 'tracker' | 'azkar' | 'quran' | 'settings';

export type LockdownStepType = 'QUESTION_PRAYED' | 'QUESTION_REASON' | 'GUIDANCE_ADVICE' | 'COMPLETED_BLESSING';

export type NightThemePreset = 'madinah' | 'night' | 'purple' | 'black' | 'sapphire';
export type DayThemePreset = 'sand' | 'white' | 'ivory' | 'sky' | 'rose' | 'mint';
export type ThemePreset = NightThemePreset | DayThemePreset;

export type AppIconId =
  | 'original'
  | 'madinah'
  | 'night'
  | 'haram'
  | 'purple'
  | 'sapphire'
  | 'sky'
  | 'black'
  | 'gold'
  | 'ivory'
  | 'rose'
  | 'mint'
  | 'sand';

export type LayoutMode = 'original' | 'cards';
export type PrayerScreenStyle = 'mihrab' | 'classic';
export type WidgetCornerStyle = 'sharp' | 'soft' | 'rounded' | 'pill';
export type WidgetThemePreset =
  | 'glass'
  | 'oled'
  | 'emerald'
  | 'light'
  | 'gold_framed'
  | 'clean_emerald'
  | ThemePreset;
export type WidgetTemplateType =
  | 'horizontal'
  | 'compact'
  | 'minimal'
  | 'gold_framed'
  | 'clean_emerald'
  | 'mihrab';
export type WidgetFontColorPreset =
  | 'auto'
  | 'white'
  | 'gold'
  | 'emerald'
  | 'dark'
  | 'sky'
  | 'rose'
  | 'purple';
export type WidgetWidthScale = 'compact' | 'medium' | 'full';
export type WidgetHeightScale = 'compact' | 'medium' | 'tall';
export type KhatmahUnitType = 'ayahs' | 'pages' | 'quarters' | 'ajzaa';

export interface KhatmahPlanConfig {
  enabled: boolean;
  unit: KhatmahUnitType;
  amountPerDay: number;
  reminderEnabled: boolean;
  reminderTimes: string[]; // ['20:30', ...]
  audioMode: 'default' | 'custom';
  customAudioName: string;
}

export interface DailyGuidanceCustomItem {
  id: string;
  type: 'quran' | 'hadith';
  text: string;
  source: string;
}

export type GuidanceDistributionMode = 'spread_day' | 'custom_times';
export type GuidanceDeliveryMode = 'popup_only' | 'popup_and_notify' | 'notify_only';

export interface DailyGuidanceSettings {
  enabled: boolean;
  inAppOnly: boolean;
  deliveryMode?: GuidanceDeliveryMode;
  distributionMode?: GuidanceDistributionMode;
  dayStartHour?: number;
  dayEndHour?: number;
  customSlotTimes?: Record<string, string>;
  reduceOnBadDay?: boolean;
  /** 0 or undefined = automatic spread (current behaviour); 1..3 = fixed count per day */
  messagesPerDay?: 0 | 1 | 2 | 3;
  /** HH:MM times used when messagesPerDay >= 1 */
  dailyMessageTimes?: string[];
  disabledIds: string[];
  customItems: DailyGuidanceCustomItem[];
}

export type LanguageMode = 'ar' | 'en';
export type TimeFormatMode = '12h' | '24h';
export type NumeralSystemMode = 'arabic' | 'english';

export interface UserPreferences {
  themeMode: 'auto' | 'day' | 'night';
  isGlassMode: boolean;
  isSoundEnabled: boolean;
  isAnimationsEnabled: boolean;
  appOpacity: number;
  dayThemePreset: DayThemePreset;
  nightThemePreset: NightThemePreset;
  themePreset: ThemePreset;
  accentColorPreset: 'gold' | 'mint' | 'blue' | 'purple';
  fontScaleLevel: '88' | '100' | '115' | '130';
  layoutMode: LayoutMode;
  prayerScreenStyle: PrayerScreenStyle;
  homeCardsOrder: string[];
  language: LanguageMode;
  timeFormat: TimeFormatMode;
  numeralSystem: NumeralSystemMode;
  selectedCity: CityLocation;
  calculationMethod: number;
  madhab: 'standard' | 'hanafi';
  manualOffsetMinutes: number;
  isDaylightSaving: boolean;
  hijriDateOffsetDays: number;
  adhanSound: 'default' | string;
  adhanVolume: number;
  isFajrTatweebEnabled: boolean;
  adhanEnabledPrayers: Record<PrayerName, boolean>;
  prayerCustomAdhans: Record<PrayerName, string>;
  autoOpenAppOnAdhan?: boolean;
  isBackgroundWorkActive: boolean;
  isWidgetActive: boolean;
  widgetSyncAppTheme: boolean;
  widgetTheme: WidgetThemePreset;
  widgetTemplate: WidgetTemplateType;
  widgetElementsOrder: string;
  widgetFontScale: '100' | '120' | '140' | '175';
  widgetOpacity: number;
  widgetCornerRadius: WidgetCornerStyle;
  widgetWidthScale: WidgetWidthScale;
  widgetHeightScale: WidgetHeightScale;
  widgetFontColor: WidgetFontColorPreset;
  widgetShowHijri: boolean;
  widgetShowCity: boolean;
  widgetShowAzkarBtn: boolean;
  widgetShowQuranBtn: boolean;
  widgetShowPrayersSummary: boolean;
  appIconStyle: AppIconId;
  permissionsStatus: Record<string, boolean>;
  customAdhanFileName: string;
  isMorningAzkarReminder: boolean;
  isEveningAzkarReminder: boolean;
  isSleepAzkarReminder: boolean;
  morningReminderTime: string;
  eveningReminderTime: string;
  sleepReminderTime: string;
  azkarReminderAudioMode: 'default' | 'custom';
  azkarCustomAudioName: string;
  lockdownEnabled: boolean;
  lockdownDurationMinutes: number;
  quranNightMode: boolean;
  quranFontSize: number;
  quranLastPage: number;
  quranBookmarks: number[];
  khatmahPlan: KhatmahPlanConfig;
  dailyGuidance: DailyGuidanceSettings;
}

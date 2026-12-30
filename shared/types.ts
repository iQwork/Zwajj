export type Gender = 'male' | 'female';
export type AccountStatus = 'active' | 'restricted' | 'suspended' | 'banned' | 'deleted';

export type PriorityLevel = 'essential' | 'secondary' | 'preferred';

export interface PriorityItem {
  key: string;
  label: string;
  mandatory: boolean;
  priorityLevel?: PriorityLevel;
  rank: number; // 1 = highest priority
}

export interface NoseShape {
  id: string;
  label: string;
  svgPath: string; // clean SVG path d attribute on 0..100 viewBox
}

export interface FacialFeatures {
  eyeShape: string; // كبيرة | متوسطة | صغيرة
  eyebrowLength: string; // طويلة | متوسطة | قصيرة
  eyebrowDensity: string; // كثيفة | متوسطة | ناعمة
  noseShapeId: string;
  smileType: string;
  skinToneIndex: number; // 0 (سمراء جداً) .. 10 (بيضاء جداً)
  allowDirectView: boolean;
}

export interface MaleDetails {
  ownsCar: boolean | null;
  carType: string;
  housing: string;
  travelAttitude: string;
  travelCustom: string;
  quickTempered: string;
  conflictStyle: string;
  conflictCustom: string;
  acceptsWifeWork: string;
  acceptsWifeWorkCustom: string;
  viewOnWomen: string;
  extraNote: string;
}

export interface FemaleDetails {
  mindset: string;
  viewOnMarriage: string;
  viewOnMen: string;
  marriageFoundation: string;
  nonNegotiables: string;
  negotiables: string;
  prefersIndependentHousing: string;
  prefersWorkingAfterMarriage: string;
  prefersTravel: string;
  prefersTravelCustom: string;
  extraNote: string;
}

export interface GlobalLifestyleProfile {
  communicationStyle?: string;
  conflictResolution?: string;
  financialStyle?: string;
  familyInvolvement?: string;
  childrenTiming?: string;
  parentingStyle?: string;
  smokingHabit?: string;
  socialEnergy?: string;
  relocationWillingness?: string;
  emotionalNeeds?: string;
  healthActivity?: string;
  languages?: string[];
}

export interface PartnerPreferences {
  ageMin: number;
  ageMax: number;
  heightRange: string; // e.g. '150-160', '160-175', '175+', 'any'
  heightMinCm?: number;
  heightMaxCm?: number;
  governorateScope: 'same' | 'neighboring' | 'all' | 'specific';
  specificGovernorates: string[];
  maritalStatuses: string[];
  educationWorkOptions: string[];
  religiosity: string;
  religion: string;
  sect: string;
  lineagePreference?: string; // لا يهمني (الكل) | سادة فقط | عوام فقط (للشيعة فقط)
  acceptsPartnerWithChildren?: string; // لا أمانع بوجود أولاد | حسب العدد والحضانة | أفضل بدون أولاد
  preferredSkinToneRange?: [number, number] | null; // optional, non-judgmental
  dressPreference?: string; // male preference for wife
  makeupPreference?: string; // male preference for wife
  housingPreference?: string; // female preference
  smokingPreference?: string; // female/both preference
  financialStability?: string; // female optional
  desiredTraits?: string[]; // traits such as الهدوء، الصبر، الكرم...
  desiredHobbies?: string[];
  priorities: PriorityItem[];
}

export interface UserProfile {
  id: string;
  displayName: string;
  gender: Gender;
  age: number;
  birthDate: string;
  governorate: string;
  maritalStatus: string;
  hasChildren?: boolean | null;
  childrenCount?: number | null;
  childrenCustody?: string;
  education: string;
  occupation: string;
  housingType?: string;
  incomeStability?: string;
  ethnicity?: string;
  hijabStyle?: string;
  marriageReadiness?: string;
  heightCm: number;
  weightKg?: number | null;
  religiosity: string;
  religion: string;
  sect: string; // optional, never inferred
  lineage?: string; // سادة | عوام | أفضل عدم الإجابة (للشيعة فقط)
  hobbies: string[];
  globalLifestyle?: GlobalLifestyleProfile;
  maleDetails?: MaleDetails;
  femaleDetails?: FemaleDetails;
  features: FacialFeatures;
  preferences: PartnerPreferences;
  covenantAccepted: boolean;
  covenantAcceptedAt?: string;
  isHidden: boolean;
  acceptingRequests: boolean;
  hideWeight: boolean;
  hideSect: boolean;
  hideLineage?: boolean;
  isOnline?: boolean;
  lastSeenAt?: string;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProfileCard {
  id: string;
  displayName: string;
  gender: Gender;
  age: number;
  governorate: string;
  maritalStatus: string;
  hasChildren?: boolean | null;
  childrenCount?: number | null;
  childrenCustody?: string;
  education: string;
  occupation: string;
  housingType?: string;
  incomeStability?: string;
  ethnicity?: string;
  hijabStyle?: string;
  marriageReadiness?: string;
  heightCm: number;
  weightKg?: number | null;
  religiosity: string;
  religion: string;
  sect?: string;
  lineage?: string;
  globalLifestyle?: GlobalLifestyleProfile;
  hobbies: string[];
  acceptingRequests: boolean;
  summaryNote: string;
  compatibility: CompatibilityResult;
  featureRequestStatus: 'none' | 'pending' | 'approved' | 'rejected' | 'direct';
  features?: FacialFeatures | null;
  marriageRequestStatus: 'none' | 'sent_pending' | 'received_pending' | 'accepted' | 'rejected';
  marriageRequestId?: string;
  conversationId?: string;
  isOnline?: boolean;
  lastSeenAt?: string;
}

export interface CompatibilityDifferenceDetail {
  category: string;
  severity: 'high' | 'medium' | 'low';
  yours: string;
  theirs: string;
  impact: string;
  advice: string;
}

export interface CompatibilityPillar {
  key: string;
  label: string;
  score: number;
  summary: string;
}

export interface CompatibilityResult {
  overall: number;
  intellectual: number;
  social: number;
  lifestyle: number;
  specs: number;
  physicalOptional: number | null;
  meetsMandatory: boolean;
  mandatoryIssues: string[];
  reasons: string[];
  differences: string[];
  detailedDifferences?: CompatibilityDifferenceDetail[];
  pillars?: CompatibilityPillar[];
  lineageMatch?: 'exact' | 'flexible' | 'mismatch';
  aToB: number;
  bToA: number;
}

export interface MatchingWeights {
  basic: number;
  personal: number;
  intellectual: number;
  lifestyle: number;
  physicalOptional: number;
}

export interface RequestUserPreview {
  id: string;
  displayName: string;
  gender: Gender;
  age: number;
  governorate: string;
  education: string;
  occupation?: string;
  maritalStatus?: string;
  hasChildren?: boolean | null;
  childrenCount?: number | null;
  religiosity?: string;
  lineage?: string;
  heightCm?: number;
  summaryNote?: string;
}

export interface MarriageRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  note: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  fromUser?: RequestUserPreview;
  toUser?: RequestUserPreview;
  conversationId?: string;
}

export interface FeatureRequest {
  id: string;
  requesterId: string;
  targetId: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
  requesterName?: string;
  targetName?: string;
  requesterPreview?: RequestUserPreview;
  targetPreview?: RequestUserPreview;
}

export interface Conversation {
  id: string;
  participantA: string;
  participantB: string;
  requestId: string;
  status: 'active' | 'ended' | 'blocked';
  createdAt: string;
  updatedAt: string;
  otherUser?: {
    id: string;
    displayName: string;
    gender: Gender;
    age: number;
    governorate: string;
    isOnline?: boolean;
    lastSeenAt?: string;
  };
  lastMessageAt?: string;
  lastMessagePreview?: string;
  unreadCount?: number;
  hasSeenReminderA?: boolean;
  hasSeenReminderB?: boolean;
  typingA?: boolean;
  typingB?: boolean;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  status: 'sent' | 'delivered' | 'read';
  createdAt: string;
  expiresAt: string;
}

export interface BlockRecord {
  id: string;
  blockerId: string;
  blockedId: string;
  createdAt: string;
  blockedName?: string;
  blockedGender?: Gender;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reportedUserId: string;
  conversationId?: string;
  messageId?: string;
  messageSnippet?: string;
  reason: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
  reporterName?: string;
  reportedName?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  senderLabel: string;
  senderType: 'system' | 'platform_admin' | 'secondary_notice';
  title: string;
  body: string;
  allowReply: boolean;
  isRead: boolean;
  replies?: Array<{ id: string; senderId: string; senderLabel: string; text: string; createdAt: string }>;
  createdAt: string;
  expiresAt: string;
}

export interface PlatformSettings {
  platformName: string;
  logoUrl: string; // empty uses crisp default monogram SVG
  weights: MatchingWeights;
  governorates: string[];
  religions: string[];
  educationLevels: string[];
  occupations: string[];
  noseShapes: NoseShape[];
  bannedWords: string[];
  safeAllowlist: string[];
  termsText: string;
  privacyText: string;
  contributionText: string;
  contributionAmountIqd: number;
  messageTtlMinutes: number;
  notificationTtlHours: number;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorType: 'admin' | 'system' | 'user';
  action: string;
  targetId?: string;
  details: string;
  createdAt: string;
}

export interface AdminUserSummary {
  id: string;
  handle: string;
  displayName: string;
  gender: Gender;
  age: number;
  governorate: string;
  maritalStatus: string;
  hasChildren?: boolean | null;
  childrenCount?: number | null;
  childrenCustody?: string;
  education: string;
  occupation: string;
  religion?: string;
  sect?: string;
  lineage?: string;
  religiosity?: string;
  housingType?: string;
  incomeStability?: string;
  ethnicity?: string;
  hijabStyle?: string;
  marriageReadiness?: string;
  heightCm?: number;
  hobbies?: string[];
  globalLifestyle?: GlobalLifestyleProfile;
  status: AccountStatus;
  isHidden: boolean;
  acceptingRequests: boolean;
  covenantAccepted: boolean;
  isOnline?: boolean;
  lastSeenAt?: string;
  passwordStatus: string; // Always indicates hashed, never exposes plaintext
  failedLoginAttempts: number;
  riskFlags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminStats {
  totalUsers: number;
  menCount: number;
  womenCount: number;
  activeUsers: number;
  hiddenUsers: number;
  onlineNowCount: number;
  covenantAcceptedCount: number;
  withChildrenCount: number;
  withoutChildrenCount: number;
  shiaCount: number;
  sadaCount: number;
  awamCount: number;
  avgAge: number;
  acceptanceRate: number;
  newUsersLast7Days: number;
  totalMarriageRequests: number;
  pendingRequests: number;
  acceptedRequests: number;
  rejectedRequests: number;
  activeConversations: number;
  endedConversations: number;
  totalBlocks: number;
  totalReports: number;
  openReports: number;
  highMatchesEstimate: number;
  byGovernorate: Record<string, number>;
  byAgeGroup: Record<string, number>;
  byEducation: Record<string, number>;
  byStatus: Record<string, number>;
  byMaritalStatus: Record<string, number>;
  byReadiness: Record<string, number>;
}

export type SwipeDirection = "left" | "up" | "right";

export type SwipeDeckMode = "talent" | "recruiter";

export interface MatchReason {
  id: string;
  label: string;
}

export interface EligibilityLock {
  locked: boolean;
  completedCount: number;
  requiredCount: number;
  message: string;
}

export interface SwipeTargetParty {
  id: string;
  name: string;
  avatarUrl?: string | null;
  username?: string | null;
  subtitle?: string | null;
}

export interface TalentSwipeItem {
  kind: "talent";
  id: string;
  jobId: string;
  title: string;
  projectTitle?: string | null;
  categoryLabel?: string | null;
  organizationName: string;
  organizationSlug?: string | null;
  organizationVerified: boolean;
  organizationOwnerId?: string | null;
  locationLabel: string;
  durationLabel?: string | null;
  payLabel: string;
  skills: string[];
  description?: string | null;
  matchScore: number;
  matchReasons: MatchReason[];
  eligibilityLock?: EligibilityLock | null;
  alreadyApplied?: boolean;
}

export interface RecruiterSwipeItem {
  kind: "recruiter";
  id: string;
  applicationId?: string | null;
  profileId: string;
  fullName: string;
  username?: string | null;
  avatarUrl?: string | null;
  primaryCraft: string;
  locationLabel: string;
  availabilityLabel?: string | null;
  verifiedCreditsCount: number;
  isVerified: boolean;
  topCredits: string[];
  skills: string[];
  bio?: string | null;
  matchScore: number;
  matchReasons: MatchReason[];
  alreadyShortlisted?: boolean;
}

export type SwipeDeckItem = TalentSwipeItem | RecruiterSwipeItem;

export interface MatchResult {
  matched: boolean;
  conversationId?: string | null;
  recipientProfileId?: string | null;
  partyName: string;
  partyAvatarUrl?: string | null;
  roleTitle: string;
  matchScore: number;
}

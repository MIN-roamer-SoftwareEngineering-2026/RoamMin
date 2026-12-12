export interface User {
  id: number;
  username: string;
  email: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string | null;
  language: "zh" | "en";
}

export interface UserSummary {
  id: number;
  username: string;
  nickname: string;
  avatarUrl: string | null;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ProfileUpdate {
  nickname: string;
  avatarUrl: string;
  bio: string;
  language: "zh" | "en";
}

export interface Trip {
  id: number;
  ownerId: number;
  title: string;
  destination: string;
  startDate: string | null;
  endDate: string | null;
  isPublic: boolean;
  createdAt: string;
}

export interface TripMember {
  id: number | null;
  userId: number;
  username: string;
  nickname: string;
  avatarUrl: string | null;
  role: "owner" | "member";
  joinedAt: string | null;
}

/** A stop stored on a trip: it references a destination by ID, not by coordinates. */
export interface TripPlace {
  id: number;
  destinationId: string;
  dayIndex: number;
  sortOrder: number;
}

/** `GET /trips/{id}/places` groups the stops by day. */
export interface TripPlaceDay {
  dayIndex: number;
  places: TripPlace[];
}

export interface BuddyPost {
  id: number;
  authorId: number;
  title: string;
  destination: string;
  travelDate: string | null;
  description: string;
  createdAt: string;
}

export interface BuddyFeedPost extends BuddyPost {
  authorName: string;
  avatarUrl: string | null;
}

export interface PublicProfile {
  id: number;
  username: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string | null;
  publishedTrips: Trip[];
  buddyPosts: BuddyPost[];
}

type AiLanguage = "en" | "zh";

export interface ItineraryRequest {
  destination: string;
  days: number;
  budget?: number;
  preferences?: string[];
  requirements?: string;
  language: AiLanguage;
}

export interface ItineraryDraft {
  destination: string;
  days: number;
  dailyItinerary: {
    day: number;
    title: string;
    activities: {
      name: string;
      description: string;
      estimatedCost: number | null;
    }[];
  }[];
  suggestions: string[];
}

export interface RoutePlanRequest {
  days: number;
  preferences?: string[];
  requirements?: string;
  language: AiLanguage;
}

/** An AI route plan; every stop is an ID from DESTINATION_SAMPLES. */
export interface RoutePlan {
  days: number;
  dailyPlan: {
    day: number;
    title: string;
    stops: { destinationId: string; reason: string }[];
  }[];
  suggestions: string[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  message: string;
  history: ChatMessage[];
  language: AiLanguage;
  travelContext?: string;
}

export interface ChatReply {
  reply: string;
}

import { http, unwrap } from "./http";
import type {
  ApiResponse,
  BuddyFeedPost,
  BuddyPost,
  PublicProfile,
  Trip,
  TripMember,
  TripPlace,
  TripPlaceDay,
} from "../types";

export const socialApi = {
  myTrips: () => unwrap<Trip[]>(http.get<ApiResponse<Trip[]>>("/trips/mine")),
  tripDetail: (id: number) =>
    unwrap<Trip>(http.get<ApiResponse<Trip>>(`/trips/${id}`)),
  createTrip: (
    input: Pick<Trip, "title" | "destination" | "startDate" | "endDate">,
  ) => unwrap<Trip>(http.post<ApiResponse<Trip>>("/trips", input)),
  publishTrip: (id: number, published: boolean) =>
    unwrap<Trip>(
      published
        ? http.put<ApiResponse<Trip>>(`/trips/${id}/publish`)
        : http.delete<ApiResponse<Trip>>(`/trips/${id}/publish`),
    ),
  tripMembers: (id: number) =>
    unwrap<TripMember[]>(
      http.get<ApiResponse<TripMember[]>>(`/trips/${id}/members`),
    ),
  // Read-only on purpose: the plan editor (#63) owns the create / move / delete calls.
  tripPlaces: (id: number) =>
    unwrap<TripPlaceDay[]>(
      http.get<ApiResponse<TripPlaceDay[]>>(`/trips/${id}/places`),
    ),
  // Writes live here so `useTripPlaces` is the only caller; see
  // docs/TRIP_PLAN_STATE.md before using them from a component.
  addTripPlace: (
    tripId: number,
    input: { destinationId: string; dayIndex: number; sortOrder: number },
  ) =>
    unwrap<TripPlace>(
      http.post<ApiResponse<TripPlace>>(`/trips/${tripId}/places`, input),
    ),
  moveTripPlace: (
    tripId: number,
    placeId: number,
    input: { dayIndex: number; sortOrder: number },
  ) =>
    unwrap<TripPlace>(
      http.patch<ApiResponse<TripPlace>>(
        `/trips/${tripId}/places/${placeId}`,
        input,
      ),
    ),
  deleteTripPlace: (tripId: number, placeId: number) =>
    unwrap<void>(
      http.delete<ApiResponse<void>>(`/trips/${tripId}/places/${placeId}`),
    ),
  inviteMember: (id: number, username: string) =>
    unwrap<Trip>(
      http.post<ApiResponse<Trip>>(`/trips/${id}/members`, { username }),
    ),
  removeMember: (id: number) =>
    unwrap<void>(http.delete<ApiResponse<void>>(`/trips/members/${id}`)),
  favorites: () =>
    unwrap<Trip[]>(http.get<ApiResponse<Trip[]>>("/trips/favorites")),
  favorite: (id: number, favorited: boolean) =>
    unwrap<void>(
      favorited
        ? http.post<ApiResponse<void>>(`/trips/${id}/favorite`)
        : http.delete<ApiResponse<void>>(`/trips/${id}/favorite`),
    ),
  buddyPosts: () =>
    unwrap<BuddyPost[]>(http.get<ApiResponse<BuddyPost[]>>("/buddy/mine")),
  buddyFeed: () =>
    unwrap<BuddyFeedPost[]>(
      http.get<ApiResponse<BuddyFeedPost[]>>("/buddy/feed"),
    ),
  createBuddyPost: (
    input: Pick<
      BuddyPost,
      "title" | "destination" | "travelDate" | "description"
    >,
  ) => unwrap<BuddyPost>(http.post<ApiResponse<BuddyPost>>("/buddy", input)),
  deleteBuddyPost: (id: number) =>
    unwrap<void>(http.delete<ApiResponse<void>>(`/buddy/${id}`)),
  publicProfile: (id: number) =>
    unwrap<PublicProfile>(http.get<ApiResponse<PublicProfile>>(`/users/${id}`)),
};

package com.minroamer.trip;

import com.minroamer.common.ApiException;
import com.minroamer.trip.TripPlaceDtos.CreateRequest;
import com.minroamer.trip.TripPlaceDtos.Day;
import com.minroamer.trip.TripPlaceDtos.MoveRequest;
import com.minroamer.trip.TripPlaceDtos.Place;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TripPlaceService {
    // Keep these IDs aligned with frontend/src/data/destinations.ts.
    private static final Set<String> DESTINATION_IDS = Set.of(
        "sanfang-qixiang", "yantaishan", "gushan", "pingtan-island",
        "shangxiahang", "west-lake-park", "fudao", "mawei-shipyard",
        "min-river-waterfront", "fzu-qishan"
    );

    private final TripRepository trips;
    private final TripMemberRepository members;
    private final TripPlaceRepository places;

    public TripPlaceService(TripRepository trips, TripMemberRepository members, TripPlaceRepository places) {
        this.trips = trips;
        this.members = members;
        this.places = places;
    }

    @Transactional(readOnly = true)
    public List<Day> list(Long userId, Long tripId) {
        Trip trip = requireTrip(tripId);
        if (!trip.getOwnerId().equals(userId) && !members.existsByTripIdAndUserId(tripId, userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only trip owners and members can view places");
        }

        Map<Integer, List<Place>> days = new LinkedHashMap<>();
        for (TripPlace place : places.findAllByTrip_IdOrderByDayIndexAscSortOrderAscIdAsc(tripId)) {
            days.computeIfAbsent(place.getDayIndex(), day -> new ArrayList<>()).add(toResponse(place));
        }

        return days.entrySet().stream()
            .map(entry -> new Day(entry.getKey(), entry.getValue()))
            .toList();
    }

    @Transactional
    public Place create(Long userId, Long tripId, CreateRequest request) {
        Trip trip = requireOwner(userId, tripId);
        if (!DESTINATION_IDS.contains(request.destinationId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown destination ID");
        }

        TripPlace place = new TripPlace(
            trip, request.destinationId(), request.dayIndex(), request.sortOrder(), userId
        );
        return toResponse(places.save(place));
    }

    @Transactional
    public Place move(Long userId, Long tripId, Long id, MoveRequest request) {
        requireOwner(userId, tripId);
        TripPlace place = requirePlace(tripId, id);
        place.moveTo(request.dayIndex(), request.sortOrder());
        return toResponse(place);
    }

    @Transactional
    public void delete(Long userId, Long tripId, Long id) {
        requireOwner(userId, tripId);
        places.delete(requirePlace(tripId, id));
    }

    private Trip requireTrip(Long tripId) {
        return trips.findById(tripId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Trip not found"));
    }

    private Trip requireOwner(Long userId, Long tripId) {
        Trip trip = requireTrip(tripId);
        if (!trip.getOwnerId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the trip owner can change places");
        }
        return trip;
    }

    private TripPlace requirePlace(Long tripId, Long id) {
        return places.findByIdAndTrip_Id(id, tripId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Trip place not found"));
    }

    private Place toResponse(TripPlace place) {
        return new Place(place.getId(), place.getDestinationId(), place.getDayIndex(), place.getSortOrder());
    }
}

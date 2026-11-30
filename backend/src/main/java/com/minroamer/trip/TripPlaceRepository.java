package com.minroamer.trip;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TripPlaceRepository extends JpaRepository<TripPlace, Long> {
    List<TripPlace> findAllByTrip_IdOrderByDayIndexAscSortOrderAscIdAsc(Long tripId);

    Optional<TripPlace> findByIdAndTrip_Id(Long id, Long tripId);
}

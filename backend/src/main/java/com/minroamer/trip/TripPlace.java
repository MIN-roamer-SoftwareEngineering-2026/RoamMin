package com.minroamer.trip;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "trip_places", indexes = @Index(
    name = "idx_trip_places_trip_day_order",
    columnList = "trip_id, day_index, sort_order"
))
public class TripPlace {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false, updatable = false)
    private Trip trip;

    @Column(name = "destination_id", nullable = false, updatable = false)
    private String destinationId;

    @Column(name = "day_index", nullable = false)
    private int dayIndex;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_by", nullable = false, updatable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected TripPlace() {}

    TripPlace(Trip trip, String destinationId, int dayIndex, int sortOrder, Long createdBy) {
        this.trip = trip;
        this.destinationId = destinationId;
        this.dayIndex = dayIndex;
        this.sortOrder = sortOrder;
        this.createdBy = createdBy;
    }

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
    }

    void moveTo(int dayIndex, int sortOrder) {
        this.dayIndex = dayIndex;
        this.sortOrder = sortOrder;
    }

    public Long getId() { return id; }
    public String getDestinationId() { return destinationId; }
    public int getDayIndex() { return dayIndex; }
    public int getSortOrder() { return sortOrder; }
    public Long getCreatedBy() { return createdBy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

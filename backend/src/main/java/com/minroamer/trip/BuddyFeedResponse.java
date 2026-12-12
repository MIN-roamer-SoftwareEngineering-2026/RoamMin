package com.minroamer.trip;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * One public community card: a buddy post enriched with the author's display
 * name and avatar so the feed does not need a request per post.
 */
public record BuddyFeedResponse(
    Long id,
    Long authorId,
    String authorName,
    String avatarUrl,
    String title,
    String destination,
    LocalDate travelDate,
    String description,
    LocalDateTime createdAt
) {}

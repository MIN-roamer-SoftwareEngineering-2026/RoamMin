package com.minroamer.trip;

import com.minroamer.common.ApiException;
import com.minroamer.user.User;
import com.minroamer.user.UserRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BuddyService {
    private final BuddyPostRepository posts;
    private final UserRepository users;
    public BuddyService(BuddyPostRepository posts, UserRepository users) {
        this.posts = posts;
        this.users = users;
    }

    @Transactional
    public BuddyPostResponse create(Long authorId, BuddyPostRequest request) {
        BuddyPost post = new BuddyPost();
        post.setAuthorId(authorId);
        post.setTitle(request.title().trim());
        post.setDestination(request.destination().trim());
        post.setTravelDate(request.travelDate());
        post.setDescription(request.description().trim());
        return BuddyPostResponse.from(posts.save(post));
    }

    @Transactional(readOnly = true)
    public List<BuddyPostResponse> mine(Long userId) {
        return posts.findAllByAuthorIdOrderByCreatedAtDesc(userId).stream().map(BuddyPostResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<BuddyPostResponse> byUser(Long userId) {
        return mine(userId);
    }

    @Transactional(readOnly = true)
    public List<BuddyFeedResponse> feed() {
        return posts.findTop30ByOrderByCreatedAtDesc().stream()
            .filter(post -> post.getTitle().trim().length() >= 2
                && post.getDescription().trim().length() >= 2)
            .map(post -> {
            User author = users.findById(post.getAuthorId()).orElse(null);
            String name = author == null
                ? "旅人"
                : (author.getNickname() == null || author.getNickname().isBlank()
                    ? author.getUsername()
                    : author.getNickname());
            String avatar = author == null ? null : author.getAvatarUrl();
            return new BuddyFeedResponse(
                post.getId(), post.getAuthorId(), name, avatar, post.getTitle(),
                post.getDestination(), post.getTravelDate(), post.getDescription(),
                post.getCreatedAt()
            );
        }).toList();
    }

    @Transactional
    public void delete(Long authorId, Long postId) {
        BuddyPost post = posts.findById(postId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Buddy post not found"));
        if (!post.getAuthorId().equals(authorId)) throw new ApiException(HttpStatus.FORBIDDEN, "Cannot delete another user's post");
        posts.delete(post);
    }
}

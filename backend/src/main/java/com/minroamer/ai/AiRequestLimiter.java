package com.minroamer.ai;

import com.minroamer.common.ApiException;
import com.minroamer.security.JwtService.Session;
import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
class AiRequestLimiter {
    private static final int ACCOUNT_LIMIT = 6;
    private static final int TOTAL_LIMIT = 30;
    private static final int CONCURRENT_LIMIT = 4;
    private static final int SESSION_MESSAGE_LIMIT = 20;
    static final String SESSION_LIMIT_MESSAGE = "AI chat session message limit reached.";

    private final Clock clock;
    private final Map<Long, Integer> accountRequests = new HashMap<>();
    private final Map<String, SessionUsage> sessionRequests = new HashMap<>();
    private long window = -1;
    private int totalRequests;
    private int activeRequests;

    AiRequestLimiter() {
        this(Clock.systemUTC());
    }

    AiRequestLimiter(Clock clock) {
        this.clock = clock;
    }

    <T> T execute(Long userId, Supplier<T> operation) {
        return execute(userId, null, operation);
    }

    <T> T executeChat(Session session, Supplier<T> operation) {
        return execute(session.userId(), session, operation);
    }

    private <T> T execute(Long userId, Session session, Supplier<T> operation) {
        acquire(userId, session);
        try {
            return operation.get();
        } finally {
            release();
        }
    }

    private synchronized void acquire(Long userId, Session session) {
        Instant now = clock.instant();
        long minute = now.getEpochSecond() / 60;
        if (minute != window) {
            window = minute;
            totalRequests = 0;
            accountRequests.clear();
            sessionRequests.values().removeIf(usage -> !usage.expiresAt().isAfter(now));
        }

        SessionUsage usage = session == null ? null : sessionRequests.get(session.id());
        if (usage != null && usage.requests() >= SESSION_MESSAGE_LIMIT) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, SESSION_LIMIT_MESSAGE);
        }
        int requests = accountRequests.getOrDefault(userId, 0);
        if (requests >= ACCOUNT_LIMIT || totalRequests >= TOTAL_LIMIT || activeRequests >= CONCURRENT_LIMIT) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI request limit reached. Wait before retrying.");
        }
        if (session != null) {
            int chatRequests = usage == null ? 0 : usage.requests();
            sessionRequests.put(session.id(), new SessionUsage(chatRequests + 1, session.expiresAt()));
        }
        accountRequests.put(userId, requests + 1);
        totalRequests++;
        activeRequests++;
    }

    private synchronized void release() {
        activeRequests--;
    }

    private record SessionUsage(int requests, Instant expiresAt) {}
}

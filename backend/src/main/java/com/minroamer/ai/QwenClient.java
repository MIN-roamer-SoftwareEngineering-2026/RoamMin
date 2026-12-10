package com.minroamer.ai;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectReader;
import com.minroamer.common.ApiException;
import java.io.IOException;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpConnectTimeoutException;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.convert.DurationStyle;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
class QwenClient {
    private static final Logger log = LoggerFactory.getLogger(QwenClient.class);
    private static final int MAX_RESPONSE_BYTES = 256 * 1024;
    private final ObjectMapper mapper;
    private final ObjectReader reader;
    private final HttpClient http;
    private final String endpoint;
    private final String model;
    private final String apiKey;
    private final Duration timeout;

    @Autowired
    QwenClient(
        ObjectMapper mapper,
        @Value("${app.ai.qwen.endpoint}") String endpoint,
        @Value("${app.ai.qwen.model}") String model,
        @Value("${app.ai.qwen.api-key}") String apiKey,
        @Value("${app.ai.qwen.timeout}") String timeout
    ) {
        this(mapper, endpoint, model, apiKey, parseTimeout(timeout), HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build());
    }

    QwenClient(ObjectMapper mapper, String endpoint, String model, String apiKey, Duration timeout, HttpClient http) {
        this.mapper = mapper;
        this.reader = mapper.reader()
            .with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .with(DeserializationFeature.FAIL_ON_READING_DUP_TREE_KEY);
        this.endpoint = endpoint;
        this.model = model;
        this.apiKey = apiKey;
        this.timeout = timeout;
        this.http = http;
    }

    String complete(List<Message> messages, boolean json, int maxTokens) {
        HttpRequest request = buildRequest(messages, json, maxTokens);
        long deadline = System.nanoTime() + timeout.toNanos();
        HttpResponse<String> response = sendWithRetry(request, deadline);

        if (response.statusCode() == 429) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI provider quota reached. Wait before retrying.");
        }
        if (response.statusCode() == 408 || response.statusCode() == 504) throw timeout();
        if (response.statusCode() == 503) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI provider is temporarily unavailable.");
        }
        if (response.statusCode() < 200 || response.statusCode() >= 300) throw unavailable();

        try {
            var choice = reader.readTree(response.body()).path("choices").path(0);
            var message = choice.path("message");
            var content = message.path("content");
            if (!message.hasNonNull("refusal") && "stop".equals(choice.path("finish_reason").asText())
                && content.isTextual()
                && !content.textValue().isBlank()) {
                return content.textValue().strip();
            }
        } catch (JsonProcessingException exception) {
            throw invalidOutput();
        }
        throw invalidOutput();
    }

    private HttpResponse<String> sendWithRetry(HttpRequest request, long deadline) {
        for (int attempt = 1; ; attempt++) {
            long started = System.nanoTime();
            try {
                var response = send(request, deadline);
                int status = response.statusCode();
                if (status < 200 || status >= 300) {
                    log.warn("Qwen HTTP failure: status={}, code={}, requestId={}, attempt={}, elapsedMs={}",
                        status, providerErrorCode(response.body()),
                        response.headers().firstValue("x-request-id").filter(QwenClient::isRequestId).orElse("-"),
                        attempt, elapsedMillis(started));
                }
                if (attempt == 1 && (status == 502 || status == 503)) continue;
                return response;
            } catch (ExecutionException exception) {
                Throwable cause = exception.getCause();
                log.warn("Qwen transport failure: type={}, attempt={}, elapsedMs={}",
                    cause.getClass().getSimpleName(), attempt, elapsedMillis(started));
                // A failed connection does not have a completion to replay.
                if (attempt == 1 && (cause instanceof ConnectException || cause instanceof HttpConnectTimeoutException)) {
                    continue;
                }
                if (cause instanceof HttpTimeoutException) throw timeout();
                throw unavailable();
            } catch (TimeoutException exception) {
                log.warn("Qwen deadline expired: attempt={}, elapsedMs={}", attempt, elapsedMillis(started));
                throw timeout();
            }
        }
    }

    private HttpResponse<String> send(HttpRequest request, long deadline)
        throws ExecutionException, TimeoutException {
        if (deadline - System.nanoTime() <= 0) throw new TimeoutException();
        var pending = http.sendAsync(request, ignored -> new BoundedBodySubscriber());
        try {
            long remaining = deadline - System.nanoTime();
            if (remaining <= 0) throw new TimeoutException();
            return pending.get(remaining, TimeUnit.NANOSECONDS);
        } catch (TimeoutException exception) {
            pending.cancel(true);
            throw exception;
        } catch (InterruptedException exception) {
            pending.cancel(true);
            Thread.currentThread().interrupt();
            throw unavailable();
        }
    }

    private String providerErrorCode(String body) {
        try {
            var root = reader.readTree(body);
            String code = root.path("error").path("code").asText(root.path("code").asText());
            return code.matches("[A-Za-z][A-Za-z0-9_.-]{0,63}") && !code.startsWith("sk-") ? code : "-";
        } catch (JsonProcessingException ignored) {
            return "-";
        }
    }

    private static boolean isRequestId(String value) {
        return value.matches("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}");
    }

    private static long elapsedMillis(long started) {
        return TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started);
    }

    private HttpRequest buildRequest(List<Message> messages, boolean json, int maxTokens) {
        if (endpoint.isBlank() || model.isBlank() || apiKey.isBlank() || timeout == null
            || timeout.compareTo(Duration.ofMillis(1)) < 0 || timeout.compareTo(Duration.ofSeconds(60)) > 0) {
            throw configurationError();
        }

        var body = mapper.createObjectNode()
            .put("model", model)
            .put("stream", false)
            .put("enable_thinking", false)
            .put("max_tokens", maxTokens);
        body.set("messages", mapper.valueToTree(messages));
        if (json) body.putObject("response_format").put("type", "json_object");

        try {
            URI uri = URI.create(endpoint);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) {
                throw configurationError();
            }
            return HttpRequest.newBuilder(uri)
                .timeout(timeout)
                .header("Authorization", "Bearer " + apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body.toString()))
                .build();
        } catch (IllegalArgumentException exception) {
            throw configurationError();
        }
    }

    static ApiException invalidOutput() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "AI returned an incomplete or invalid response. Try again.");
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "AI provider is unavailable. Try again later.");
    }

    private static ApiException timeout() {
        return new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI provider took too long to respond. Try again.");
    }

    private static ApiException configurationError() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI service is not configured.");
    }

    private static Duration parseTimeout(String value) {
        try {
            return DurationStyle.detectAndParse(value);
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private static final class BoundedBodySubscriber implements HttpResponse.BodySubscriber<String> {
        private final HttpResponse.BodySubscriber<String> delegate =
            HttpResponse.BodySubscribers.ofString(StandardCharsets.UTF_8);
        private int remaining = MAX_RESPONSE_BYTES;
        private Flow.Subscription subscription;
        private boolean limitExceeded;

        @Override
        public CompletionStage<String> getBody() {
            return delegate.getBody();
        }

        @Override
        public void onSubscribe(Flow.Subscription subscription) {
            this.subscription = subscription;
            delegate.onSubscribe(subscription);
        }

        @Override
        public void onNext(List<ByteBuffer> buffers) {
            if (limitExceeded) return;
            for (ByteBuffer buffer : buffers) {
                remaining -= buffer.remaining();
                if (remaining < 0) {
                    limitExceeded = true;
                    delegate.onError(new IOException("AI provider response exceeded the byte limit"));
                    subscription.cancel();
                    return;
                }
            }
            delegate.onNext(buffers);
        }

        @Override
        public void onError(Throwable error) {
            if (!limitExceeded) delegate.onError(error);
        }

        @Override
        public void onComplete() {
            if (!limitExceeded) delegate.onComplete();
        }
    }

    record Message(String role, String content) {}
}

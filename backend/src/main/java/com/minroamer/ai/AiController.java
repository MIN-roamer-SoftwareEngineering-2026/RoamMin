package com.minroamer.ai;

import com.minroamer.ai.dto.ChatRequest;
import com.minroamer.ai.dto.ItineraryDraft;
import com.minroamer.ai.dto.ItineraryRequest;
import com.minroamer.ai.dto.RoutePlan;
import com.minroamer.ai.dto.RoutePlanRequest;
import com.minroamer.api.ApiResponse;
import com.minroamer.security.JwtService.Session;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai")
class AiController {
    private final AiService service;

    AiController(AiService service) {
        this.service = service;
    }

    @PostMapping("/generate-itinerary")
    ApiResponse<ItineraryDraft> generate(Authentication auth, @Valid @RequestBody ItineraryRequest request) {
        return ApiResponse.success(service.generate((Long) auth.getPrincipal(), request));
    }

    @PostMapping("/plan-trip")
    ApiResponse<RoutePlan> planTrip(Authentication auth, @Valid @RequestBody RoutePlanRequest request) {
        return ApiResponse.success(service.planTrip((Long) auth.getPrincipal(), request));
    }

    @PostMapping("/chat")
    ApiResponse<ChatResponse> chat(Authentication auth, @Valid @RequestBody ChatRequest request) {
        return ApiResponse.success(new ChatResponse(service.chat((Session) auth.getDetails(), request)));
    }

    record ChatResponse(String reply) {}
}

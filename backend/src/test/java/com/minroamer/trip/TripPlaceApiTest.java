package com.minroamer.trip;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:trip-places-api-test",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.main.lazy-initialization=true",
    "app.jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class TripPlaceApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private String owner;
    private String member;
    private String outsider;
    private String placesPath;

    @BeforeAll
    void registerUsers() throws Exception {
        owner = register("placesowner");
        member = register("placesmember");
        outsider = register("placesoutsider");
    }

    @BeforeEach
    void createTripAndInviteMember() throws Exception {
        String response = mvc.perform(post("/api/v1/trips")
                .header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"title":"Fuzhou weekend","destination":"Fuzhou",
                     "startDate":"2026-12-01","endDate":"2026-12-02"}
                    """))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        String tripPath = "/api/v1/trips/" + json.readTree(response).path("data").path("id").asLong();
        placesPath = tripPath + "/places";

        mvc.perform(post(tripPath + "/members")
                .header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"username":"placesmember"}
                    """))
            .andExpect(status().isOk());
    }

    @Test
    void ownerCanCreateMoveAndDeleteAndMemberSeesSortedDays() throws Exception {
        long laterPlace = addPlace("gushan", 0, 2);
        long earlierPlace = addPlace("yantaishan", 0, 0);
        long nextDayPlace = addPlace("fudao", 1, 1);

        mvc.perform(get(placesPath).header("Authorization", member))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()").value(2))
            .andExpect(jsonPath("$.data[0].dayIndex").value(0))
            .andExpect(jsonPath("$.data[0].places[0].id").value(org.hamcrest.Matchers.equalTo(earlierPlace), Long.class))
            .andExpect(jsonPath("$.data[0].places[1].id").value(org.hamcrest.Matchers.equalTo(laterPlace), Long.class))
            .andExpect(jsonPath("$.data[1].dayIndex").value(1));

        mvc.perform(patch(placesPath + "/" + laterPlace)
                .header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"dayIndex":1,"sortOrder":0}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.dayIndex").value(1))
            .andExpect(jsonPath("$.data.sortOrder").value(0));

        mvc.perform(get(placesPath).header("Authorization", owner))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].places.length()").value(1))
            .andExpect(jsonPath("$.data[1].places[0].id").value(org.hamcrest.Matchers.equalTo(laterPlace), Long.class))
            .andExpect(jsonPath("$.data[1].places[1].id").value(org.hamcrest.Matchers.equalTo(nextDayPlace), Long.class));

        mvc.perform(delete(placesPath + "/" + laterPlace).header("Authorization", owner))
            .andExpect(status().isOk());

        mvc.perform(get(placesPath).header("Authorization", owner))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[1].places.length()").value(1))
            .andExpect(jsonPath("$.data[1].places[0].id").value(org.hamcrest.Matchers.equalTo(nextDayPlace), Long.class));
    }

    @Test
    void rejectsWritesByMembersAndReadsByOutsidersAndAnonymousUsers() throws Exception {
        long id = addPlace("gushan", 0, 0);

        mvc.perform(get(placesPath).header("Authorization", outsider))
            .andExpect(status().isForbidden());

        mvc.perform(get(placesPath))
            .andExpect(status().isUnauthorized());

        mvc.perform(post(placesPath).header("Authorization", member)
                .contentType(MediaType.APPLICATION_JSON)
                .content(placeBody("fudao", 0, 1)))
            .andExpect(status().isForbidden());

        mvc.perform(patch(placesPath + "/" + id).header("Authorization", member)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"dayIndex":1,"sortOrder":0}
                    """))
            .andExpect(status().isForbidden());

        mvc.perform(delete(placesPath + "/" + id).header("Authorization", member))
            .andExpect(status().isForbidden());
    }

    @Test
    void acceptsFuzhouUniversityQishanCampus() throws Exception {
        addPlace("fzu-qishan", 0, 0);
    }

    @Test
    void unknownDestinationReturnsReadableBadRequest() throws Exception {
        mvc.perform(post(placesPath).header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON)
                .content(placeBody("unknown-destination", 0, 0)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value(400))
            .andExpect(jsonPath("$.message").value("Unknown destination ID"));
    }

    private long addPlace(String destinationId, int dayIndex, int sortOrder) throws Exception {
        String response = mvc.perform(post(placesPath).header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON)
                .content(placeBody(destinationId, dayIndex, sortOrder)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.destinationId").value(destinationId))
            .andReturn().getResponse().getContentAsString();
        return json.readTree(response).path("data").path("id").asLong();
    }

    private String placeBody(String destinationId, int dayIndex, int sortOrder) {
        return """
            {"destinationId":"%s","dayIndex":%d,"sortOrder":%d}
            """.formatted(destinationId, dayIndex, sortOrder);
    }

    private String register(String username) throws Exception {
        String response = mvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"username":"%s","email":"%s@example.test","password":"fixture-password"}
                    """.formatted(username, username)))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        return "Bearer " + json.readTree(response).path("data").path("token").asText();
    }
}

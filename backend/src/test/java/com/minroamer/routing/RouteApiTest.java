package com.minroamer.routing;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:route-api-test",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.main.lazy-initialization=true",
    "app.jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
})
@AutoConfigureMockMvc
class RouteApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @Test
    void authenticatedUserCanRequestOrderedRouteGeometry() throws Exception {
        mvc.perform(post("/api/v1/routes")
                .header("Authorization", register("routeuser"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"dayIndex":2,"mode":"walking","stops":[
                      {"lat":26.0806,"lng":119.2978},
                      {"lat":26.0567,"lng":119.3111}
                    ]}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.dayIndex").value(2))
            .andExpect(jsonPath("$.data.coordinates[0][0]").value(119.2978))
            .andExpect(jsonPath("$.data.coordinates[0][1]").value(26.0806))
            .andExpect(jsonPath("$.data.coordinates[1][0]").value(119.3111))
            .andExpect(jsonPath("$.data.coordinates[1][1]").value(26.0567));
    }

    @Test
    void routeRequestRequiresAtLeastTwoValidStops() throws Exception {
        mvc.perform(post("/api/v1/routes")
                .header("Authorization", register("invalidrouteuser"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"dayIndex":0,"mode":"driving","stops":[{"lat":95,"lng":119.2978}]}
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value(400));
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

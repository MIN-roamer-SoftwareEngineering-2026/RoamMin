package com.minroamer.trip;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@EnabledIfEnvironmentVariable(named = "ROAMMIN_MYSQL_SMOKE", matches = "true")
@ActiveProfiles("prod")
@SpringBootTest(properties = "app.jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class MySqlProfileTest {
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper mapper;
    @Autowired private DataSource dataSource;

    @Test
    void demoAccountsCanShareATripStoredInMySql() throws Exception {
        try (var connection = dataSource.getConnection()) {
            assertThat(connection.getMetaData().getDatabaseProductName()).isEqualTo("MySQL");
        }

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String owner = register("beta-owner-" + suffix);
        String guestName = "beta-guest-" + suffix;
        String guest = register(guestName);
        String trip = mvc.perform(post("/api/v1/trips")
                .header("Authorization", "Bearer " + owner)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of("title", "福州周末游", "destination", "福州"))))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long tripId = mapper.readTree(trip).path("data").path("id").asLong();
        assertThat(tripId).isPositive();

        mvc.perform(post("/api/v1/trips/" + tripId + "/members")
                .header("Authorization", "Bearer " + owner)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of("username", guestName))))
            .andExpect(status().isOk());
        mvc.perform(get("/api/v1/trips/mine").header("Authorization", "Bearer " + guest))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].id").value(tripId))
            .andExpect(jsonPath("$.data[0].title").value("福州周末游"));
    }

    private String register(String username) throws Exception {
        String result = mvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "username", username, "email", username + "@example.test", "password", "Beta-check-" + username))))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(result).path("data").path("token").asText();
    }
}

package com.minroamer.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.minroamer.security.JwtService;
import com.minroamer.user.User;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest(properties = {
    "app.jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "spring.datasource.url=jdbc:h2:mem:ai-route-plan-test;DB_CLOSE_DELAY=-1",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
@Import(AiEndpointsTest.FixedQuotaClock.class)
class AiRoutePlanTest {
    private static final String PLAN = "/api/v1/ai/plan-trip";
    private static final String REQUEST = """
        {"days":2,"preferences":["History"],"requirements":"Not too much walking","language":"zh"}
        """;
    private static final AtomicLong ACCOUNTS = new AtomicLong(1000);

    @Autowired private MockMvc mvc;
    @Autowired private JwtService jwt;
    @Autowired private ObjectMapper mapper;
    @MockBean private QwenClient client;

    @Test
    void requiresAuthentication() throws Exception {
        mvc.perform(post(PLAN).contentType(MediaType.APPLICATION_JSON).content(REQUEST))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value(401));
        verifyNoInteractions(client);
    }

    @Test
    void returnsCataloguePlanAndSendsTheCatalogueToTheModel() throws Exception {
        when(client.complete(anyList(), eq(true), anyInt())).thenAnswer(call -> {
            List<QwenClient.Message> messages = call.getArgument(0);
            assertThat(messages.get(0).content())
                .contains("sanfang-qixiang", "fzu-qishan", "Simplified Chinese");
            var input = mapper.readTree(messages.get(1).content());
            assertThat(input.path("days").intValue()).isEqualTo(2);
            assertThat(input.path("requirements").asText()).isEqualTo("Not too much walking");
            return """
                {"providerTrace":"x","dailyPlan":[
                {"day":1,"title":"老城","stops":[
                  {"destinationId":"sanfang-qixiang","reason":"坊巷历史"},
                  {"destinationId":"shangxiahang","reason":"步行可达","extra":"ignored"}]},
                {"day":2,"title":"西郊","stops":[{"destinationId":"fzu-qishan","reason":"大学城"}]}
                ],"suggestions":["出发前确认开放时间"]}
                """;
        });

        mvc.perform(authenticated(REQUEST))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.days").value(2))
            .andExpect(jsonPath("$.data.providerTrace").doesNotExist())
            .andExpect(jsonPath("$.data.dailyPlan[0].stops.length()").value(2))
            .andExpect(jsonPath("$.data.dailyPlan[0].stops[1].destinationId").value("shangxiahang"))
            .andExpect(jsonPath("$.data.dailyPlan[0].stops[1].extra").doesNotExist())
            .andExpect(jsonPath("$.data.dailyPlan[1].stops[0].destinationId").value("fzu-qishan"))
            .andExpect(jsonPath("$.data.suggestions[0]").value("出发前确认开放时间"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "{}",
        "{\"days\":0}",
        "{\"days\":6}",
        "{\"days\":\"2\"}",
        "{\"days\":2,\"language\":\"fr\"}",
        "{\"days\":2,\"preferences\":[\"\"]}"
    })
    void invalidInputReturns400BeforeCallingTheModel(String body) throws Exception {
        mvc.perform(authenticated(body))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value(400));
        verifyNoInteractions(client);
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "not JSON",
        "{\"dailyPlan\":[]}",
        // wrong day count, unknown ID, repeated ID, empty day, five stops, missing reason, wrong day number
        "{\"dailyPlan\":[{\"day\":1,\"title\":\"A\",\"stops\":[{\"destinationId\":\"gushan\",\"reason\":\"A\"}]}]}",
        "{\"dailyPlan\":[{\"day\":1,\"title\":\"A\",\"stops\":[{\"destinationId\":\"gushan\",\"reason\":\"A\"}]},"
            + "{\"day\":2,\"title\":\"B\",\"stops\":[{\"destinationId\":\"made-up\",\"reason\":\"B\"}]}]}",
        "{\"dailyPlan\":[{\"day\":1,\"title\":\"A\",\"stops\":[{\"destinationId\":\"gushan\",\"reason\":\"A\"}]},"
            + "{\"day\":2,\"title\":\"B\",\"stops\":[{\"destinationId\":\"gushan\",\"reason\":\"B\"}]}]}",
        "{\"dailyPlan\":[{\"day\":1,\"title\":\"A\",\"stops\":[]},"
            + "{\"day\":2,\"title\":\"B\",\"stops\":[{\"destinationId\":\"gushan\",\"reason\":\"B\"}]}]}",
        "{\"dailyPlan\":[{\"day\":1,\"title\":\"A\",\"stops\":[{\"destinationId\":\"gushan\",\"reason\":\"A\"},"
            + "{\"destinationId\":\"fudao\",\"reason\":\"A\"},{\"destinationId\":\"yantaishan\",\"reason\":\"A\"},"
            + "{\"destinationId\":\"west-lake-park\",\"reason\":\"A\"},{\"destinationId\":\"mawei-shipyard\",\"reason\":\"A\"}]},"
            + "{\"day\":2,\"title\":\"B\",\"stops\":[{\"destinationId\":\"fzu-qishan\",\"reason\":\"B\"}]}]}",
        "{\"dailyPlan\":[{\"day\":1,\"title\":\"A\",\"stops\":[{\"destinationId\":\"gushan\"}]},"
            + "{\"day\":2,\"title\":\"B\",\"stops\":[{\"destinationId\":\"fudao\",\"reason\":\"B\"}]}]}",
        "{\"dailyPlan\":[{\"day\":1,\"title\":\"A\",\"stops\":[{\"destinationId\":\"gushan\",\"reason\":\"A\"}]},"
            + "{\"day\":3,\"title\":\"B\",\"stops\":[{\"destinationId\":\"fudao\",\"reason\":\"B\"}]}]}"
    })
    void invalidModelOutputReturns502(String output) throws Exception {
        when(client.complete(anyList(), eq(true), anyInt())).thenReturn(output);
        mvc.perform(authenticated(REQUEST))
            .andExpect(status().isBadGateway()).andExpect(jsonPath("$.data").value(nullValue()));
    }

    private MockHttpServletRequestBuilder authenticated(String body) {
        User user = new User();
        ReflectionTestUtils.setField(user, "id", ACCOUNTS.getAndIncrement());
        return post(PLAN).header("Authorization", "Bearer " + jwt.issue(user))
            .contentType(MediaType.APPLICATION_JSON).content(body);
    }
}

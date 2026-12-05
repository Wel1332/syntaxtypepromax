package com.syntaxtype.demo.features.statistics.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.syntaxtype.demo.core.enums.Role;
import com.syntaxtype.demo.core.security.CustomUserDetails;
import com.syntaxtype.demo.features.lesson.entity.BugMisses;
import com.syntaxtype.demo.features.lesson.entity.DrillAttempt;
import com.syntaxtype.demo.features.lesson.entity.Score;
import com.syntaxtype.demo.features.lesson.repository.DrillAttemptRepository;
import com.syntaxtype.demo.features.lesson.repository.ScoreRepository;
import com.syntaxtype.demo.features.statistics.repository.LeaderboardRepository;
import com.syntaxtype.demo.features.translation.entity.TranslationAttempt;
import com.syntaxtype.demo.features.translation.entity.TranslationAttemptItem;
import com.syntaxtype.demo.features.translation.repository.TranslationAttemptItemRepository;
import com.syntaxtype.demo.features.translation.repository.TranslationAttemptRepository;
import com.syntaxtype.demo.features.user.entity.User;
import com.syntaxtype.demo.features.user.repository.UserRepository;
import com.syntaxtype.demo.support.TestAccounts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The teacher dashboard's filters (SRS T4.1, OI-07): ?classId=&from=&to= on
 * every export, the classes a user may pick, and the PDF report.
 *
 * Ana and Ben are in Section A, Mr Diaz's class; Cy is in Section B, Ms
 * Lim's. Ana plays Bug Smasher's Pre-Test on 1 September, Practice on the
 * 10th, 20th and 21st (at midnight), and the Post-Test on the 25th. Ben plays
 * Syntax Sniper's Pre-Test a second before midnight on the 15th, Cy Bug
 * Smasher's a midnight later.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Analytics filters and the PDF report")
class AnalyticsFiltersTest {

    private static final LocalDateTime SEPT = LocalDateTime.of(2026, 9, 1, 10, 0);

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ScoreRepository scoreRepository;
    @Autowired private DrillAttemptRepository drillAttemptRepository;
    @Autowired private LeaderboardRepository leaderboardRepository;
    @Autowired private TranslationAttemptRepository attemptRepository;
    @Autowired private TranslationAttemptItemRepository itemRepository;

    private User diaz;
    private User lim;
    private User admin;
    private User ana;
    private User ben;
    private User cy;
    private long sectionA;
    private long sectionB;
    private String sectionAName;

    @BeforeEach
    void world() throws Exception {
        itemRepository.deleteAll();
        attemptRepository.deleteAll();
        drillAttemptRepository.deleteAll();
        scoreRepository.deleteAll();
        leaderboardRepository.deleteAll();

        diaz = account("flt-diaz-", Role.TEACHER);
        lim = account("flt-lim-", Role.TEACHER);
        admin = account("flt-admin-", Role.ADMIN);
        ana = student("flt-ana-", "Ana", "Cruz");
        ben = student("flt-ben-", "Ben", "Reyes");
        cy = student("flt-cy-", "Cy", "Tan");

        sectionAName = "Section A " + System.nanoTime();
        JsonNode a = createClass(diaz, sectionAName);
        sectionA = a.get("classroomId").asLong();
        join(ana, a.get("classCode").asText());
        join(ben, a.get("classCode").asText());
        JsonNode b = createClass(lim, "Section B " + System.nanoTime());
        sectionB = b.get("classroomId").asLong();
        join(cy, b.get("classCode").asText());

        Score anaPre = session(ana, "BUG_SMASHER", "PRE_TEST", SEPT, 60, 100);
        anaPre.setBugMisses(BugMisses.from(Map.of("missing-terminator", 2, "wrong-operator", 1)));
        scoreRepository.save(anaPre);
        session(ana, "BUG_SMASHER", "PRACTICE", SEPT.withDayOfMonth(10), 70, 120);
        session(ana, "BUG_SMASHER", "PRACTICE", SEPT.withDayOfMonth(20), 75, 130);
        session(ana, "BUG_SMASHER", "PRACTICE", LocalDateTime.of(2026, 9, 21, 0, 0), 78, 135);
        session(ana, "BUG_SMASHER", "POST_TEST", SEPT.withDayOfMonth(25), 90, 200);
        Score benPre = session(ben, "SYNTAX_SAVER", "PRE_TEST", LocalDateTime.of(2026, 9, 15, 23, 59, 59), 50, 80);
        Score cyPre = session(cy, "BUG_SMASHER", "PRE_TEST", LocalDateTime.of(2026, 9, 16, 0, 0), 40, 60);

        drill(anaPre, "D-ana");
        drill(cyPre, "D-cy");
        round(ben, benPre.getSubmittedAt(), "P-ben");
        round(cy, cyPre.getSubmittedAt(), "P-cy");
    }

    // ── Fixtures ────────────────────────────────────────────────────────────

    private User account(String prefix, Role role) {
        User u = new User();
        u.setUsername(prefix + System.nanoTime());
        u.setEmail(u.getUsername() + "@example.invalid");
        u.setPassword("irrelevant");
        u.setUserRole(role);
        return TestAccounts.save(userRepository, u);
    }

    private User student(String prefix, String first, String last) throws Exception {
        User u = account(prefix, Role.STUDENT);
        Map<String, String> profile = Map.of(
                "firstName", first, "lastName", last, "universityEmail", u.getEmail(),
                "course", "BSIT", "yearLevel", "2", "className", "IT 2", "section", "BSIT-2A");
        mockMvc.perform(post("/api/students").param("userId", u.getUserId().toString())
                        .contentType("application/json").content(objectMapper.writeValueAsString(profile))
                        .with(as(u)))
                .andExpect(status().isOk());
        return u;
    }

    private JsonNode createClass(User teacher, String name) throws Exception {
        String body = mockMvc.perform(post("/api/classes").with(as(teacher))
                        .contentType("application/json").content(objectMapper.writeValueAsString(Map.of("name", name))))
                .andExpect(status().is2xxSuccessful())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(body);
    }

    private void join(User student, String code) throws Exception {
        mockMvc.perform(post("/api/classes/join").with(as(student))
                        .contentType("application/json").content(objectMapper.writeValueAsString(Map.of("classCode", code))))
                .andExpect(status().is2xxSuccessful());
    }

    private Score session(User u, String type, String mode, LocalDateTime at, int accuracy, int score) {
        Score s = new Score();
        s.setUser(u);
        s.setChallengeType(type);
        s.setModeType(mode);
        s.setSubmittedAt(at);
        s.setScore(score);
        s.setAccuracy(accuracy);
        s.setCorrectCount(accuracy / 10);
        s.setErrorCount(10 - accuracy / 10);
        s.setTotalCount(10);
        s.setTimeInSeconds(60);
        return scoreRepository.save(s);
    }

    private void drill(Score session, String itemId) {
        DrillAttempt d = new DrillAttempt();
        d.setScore(session);
        d.setPosition(1);
        d.setItemId(itemId);
        d.setCleared(true);
        drillAttemptRepository.save(d);
    }

    private void round(User player, LocalDateTime startedAt, String itemId) {
        TranslationAttempt a = new TranslationAttempt();
        a.setUser(player);
        a.setMode("PRE_TEST");
        a.setBankSource("BUILT_IN");
        a.setStartedAt(startedAt.atZone(ZoneId.systemDefault()).toInstant());
        attemptRepository.save(a);
        TranslationAttemptItem i = new TranslationAttemptItem();
        i.setAttempt(a);
        i.setItemId(itemId);
        i.setPosition(0);
        i.setShownAt(a.getStartedAt());
        itemRepository.save(i);
    }

    private RequestPostProcessor as(User user) {
        CustomUserDetails principal = new CustomUserDetails(user);
        return authentication(new UsernamePasswordAuthenticationToken(principal, "n/a", principal.getAuthorities()));
    }

    private ResultActions call(User user, String path) throws Exception {
        return mockMvc.perform(get(path).with(as(user)));
    }

    private String download(User user, String path) throws Exception {
        return call(user, path).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    /** Rows as column → cell, for exports whose cells hold no commas. */
    private static List<Map<String, String>> rows(String csv) {
        String[] lines = csv.split("\n");
        String[] header = lines[0].split(",", -1);
        List<Map<String, String>> rows = new ArrayList<>();
        for (int i = 1; i < lines.length; i++) {
            String[] cells = lines[i].split(",", -1);
            Map<String, String> row = new LinkedHashMap<>();
            for (int c = 0; c < header.length; c++) row.put(header[c], cells[c]);
            rows.add(row);
        }
        return rows;
    }

    private List<String> column(User user, String path, String column) throws Exception {
        return rows(download(user, path)).stream().map(r -> r.get(column)).toList();
    }

    /** The PDF's text; the extractor runs a table row's cells together. */
    private String pdfText(byte[] pdf) throws Exception {
        PdfReader reader = new PdfReader(pdf);
        try {
            PdfTextExtractor extractor = new PdfTextExtractor(reader);
            StringBuilder text = new StringBuilder();
            for (int page = 1; page <= reader.getNumberOfPages(); page++) text.append(extractor.getTextFromPage(page)).append('\n');
            return text.toString();
        } finally {
            reader.close();
        }
    }

    // ── Class ───────────────────────────────────────────────────────────────

    @Test
    @DisplayName("a class narrows every export to its students")
    void classNarrowsEveryExport() throws Exception {
        String q = "?classId=" + sectionA;

        assertThat(column(diaz, "/api/analytics/sessions.csv" + q, "Username"))
                .containsOnly(ana.getUsername(), ben.getUsername()).hasSize(6);
        assertThat(column(diaz, "/api/analytics/drills.csv" + q, "Drill Id")).containsExactly("D-ana");
        assertThat(column(diaz, "/api/analytics/translation-items.csv" + q, "Prompt Id")).containsExactly("P-ben");
        assertThat(column(diaz, "/api/analytics/progress.csv" + q, "Username"))
                .containsExactlyInAnyOrder(ana.getUsername(), ben.getUsername());
        assertThat(column(diaz, "/api/analytics/students.csv" + q, "Username"))
                .containsExactlyInAnyOrder(ana.getUsername(), ben.getUsername());

        call(diaz, "/api/analytics/progress" + q).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].game").value("BUG_SMASHER"))
                .andExpect(jsonPath("$[0].studentsAssessed").value(1))
                .andExpect(jsonPath("$[0].avgImprovementPercent").value(30.0))
                .andExpect(jsonPath("$[0].rows.length()").value(1));
    }

    @Test
    @DisplayName("without a class, the exports cover every student, as before")
    void noClassCoversEveryone() throws Exception {
        assertThat(column(diaz, "/api/analytics/sessions.csv", "Username"))
                .contains(ana.getUsername(), ben.getUsername(), cy.getUsername()).hasSize(7);
        assertThat(column(diaz, "/api/analytics/drills.csv", "Drill Id")).containsExactlyInAnyOrder("D-ana", "D-cy");
        assertThat(column(diaz, "/api/analytics/students.csv", "Username"))
                .contains(ana.getUsername(), ben.getUsername(), cy.getUsername());
    }

    @Test
    @DisplayName("a teacher can't pick another teacher's class, an admin can, and a missing class is not found")
    void classOwnership() throws Exception {
        for (String path : List.of("sessions.csv", "drills.csv", "translation-items.csv", "progress", "progress.csv",
                "students.csv", "report.pdf")) {
            call(diaz, "/api/analytics/" + path + "?classId=" + sectionB).andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.message").value("You do not own this class."));
        }
        assertThat(column(admin, "/api/analytics/sessions.csv?classId=" + sectionB, "Username")).containsExactly(cy.getUsername());
        call(diaz, "/api/analytics/sessions.csv?classId=987654321").andExpect(status().isNotFound());
        call(ana, "/api/analytics/sessions.csv?classId=" + sectionA).andExpect(status().isForbidden());
    }

    // ── Days ────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("days narrow the exports, both ends included, and a session keeps its number")
    void daysNarrowTheExports() throws Exception {
        List<Map<String, String>> rows = rows(download(diaz, "/api/analytics/sessions.csv?from=2026-09-16&to=2026-09-20"));

        assertThat(rows).extracting(r -> r.get("Username") + " " + r.get("Mode") + " " + r.get("Session No") + " " + r.get("Submitted At"))
                .containsExactlyInAnyOrder(
                        ana.getUsername() + " PRACTICE 2 20/09/2026 10:00:00",
                        cy.getUsername() + " PRE_TEST 1 16/09/2026 00:00:00");

        assertThat(column(diaz, "/api/analytics/sessions.csv?from=2026-09-21", "Submitted At"))
                .containsExactlyInAnyOrder("21/09/2026 00:00:00", "25/09/2026 10:00:00");
        assertThat(column(diaz, "/api/analytics/sessions.csv?to=2026-09-01", "Submitted At")).containsExactly("01/09/2026 10:00:00");
        assertThat(column(diaz, "/api/analytics/drills.csv?from=2026-09-02", "Drill Id")).containsExactly("D-cy");
        assertThat(column(diaz, "/api/analytics/translation-items.csv?to=2026-09-15", "Prompt Id")).containsExactly("P-ben");
    }

    @Test
    @DisplayName("progress counts only the class and days: a Post-Test after the range leaves no pair")
    void progressInRange() throws Exception {
        call(diaz, "/api/analytics/progress?classId=" + sectionA + "&to=2026-09-24").andExpect(status().isOk())
                .andExpect(jsonPath("$[0].studentsAssessed").value(0))
                .andExpect(jsonPath("$[0].rows[0].prePercent").value(60))
                .andExpect(jsonPath("$[0].rows[0].postPercent").doesNotExist());
    }

    @Test
    @DisplayName("a start after the end, or a day that isn't a date, is refused")
    void badDays() throws Exception {
        call(diaz, "/api/analytics/sessions.csv?from=2026-09-20&to=2026-09-10").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The start date is after the end date."));
        call(diaz, "/api/analytics/sessions.csv?from=2026-13-01").andExpect(status().isBadRequest());
        call(diaz, "/api/analytics/sessions.csv?classId=all").andExpect(status().isBadRequest());
    }

    // ── Classes to pick ─────────────────────────────────────────────────────

    @Test
    @DisplayName("a teacher picks from their own classes, an admin from all, with the days' time zone")
    void cohorts() throws Exception {
        call(diaz, "/api/analytics/cohorts").andExpect(status().isOk())
                .andExpect(jsonPath("$.timeZone").value(ZoneId.systemDefault().getId()))
                .andExpect(jsonPath("$.cohorts.length()").value(1))
                .andExpect(jsonPath("$.cohorts[0].classroomId").value(sectionA))
                .andExpect(jsonPath("$.cohorts[0].studentCount").value(2));

        JsonNode all = objectMapper.readTree(download(admin, "/api/analytics/cohorts")).get("cohorts");
        assertThat(StreamSupport.stream(all.spliterator(), false).map(c -> c.get("classroomId").asLong()))
                .contains(sectionA, sectionB);

        call(ana, "/api/analytics/cohorts").andExpect(status().isForbidden());
    }

    // ── PDF ─────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("the PDF report covers the class and days it was asked for")
    void pdfReport() throws Exception {
        byte[] pdf = call(diaz, "/api/analytics/report.pdf?classId=" + sectionA + "&from=2026-09-01&to=2026-09-30")
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"syntaxtype_report.pdf\""))
                .andReturn().getResponse().getContentAsByteArray();

        assertThat(new String(pdf, 0, 5)).isEqualTo("%PDF-");
        String text = pdfText(pdf);
        assertThat(text).contains("SyntaxType study report", "Class: " + sectionAName + " (2 students)",
                "Days: 01/09/2026 to 30/09/2026", ZoneId.systemDefault().getId());
        assertThat(text).containsPattern("Bug Smasher \\(Falling Code\\)\\s*1\\s*60\\.0%\\s*90\\.0%\\s*\\+30\\.0\\s*100\\.0\\s*200\\.0");
        assertThat(text).containsPattern("Practice\\s*3\\s*1\\s*74\\.3%\\s*128\\.3");
        assertThat(text).containsPattern("Bug Smasher \\(Falling Code\\)\\s*Pre-Test\\s*1\\s*1\\s*60\\.0%\\s*100\\.0");
        assertThat(text).containsPattern("Missing terminator\\s*2").containsPattern("Wrong operator\\s*1");
        assertThat(text).contains("Ana Cruz", "Ben Reyes").doesNotContain("Cy Tan");
    }

    @Test
    @DisplayName("an unfiltered report says it covers everyone and every day; students can't have one")
    void pdfReportUnfiltered() throws Exception {
        byte[] pdf = call(admin, "/api/analytics/report.pdf").andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(pdfText(pdf)).contains("Class: all students", "Days: all", "Cy Tan");

        call(ana, "/api/analytics/report.pdf").andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("the report and the exports of 1,500 sessions each take well under SRS T4.1's 5 seconds")
    void exportsAreQuick() throws Exception {
        List<Score> many = new ArrayList<>();
        for (int i = 0; i < 1500; i++) {
            Score s = new Score();
            s.setUser(i % 2 == 0 ? ana : ben);
            s.setChallengeType(i % 3 == 0 ? "SYNTAX_SAVER" : "BUG_SMASHER");
            s.setModeType("PRACTICE");
            s.setSubmittedAt(SEPT.plusMinutes(i));
            s.setAccuracy(70);
            s.setTotalCount(10);
            many.add(s);
        }
        scoreRepository.saveAll(many);

        for (String path : List.of("report.pdf", "sessions.csv", "progress.csv")) {
            long started = System.nanoTime();
            call(diaz, "/api/analytics/" + path + "?classId=" + sectionA + "&from=2026-09-01&to=2026-09-30")
                    .andExpect(status().isOk());
            assertThat((System.nanoTime() - started) / 1_000_000).as(path + " in ms").isLessThan(5_000);
        }
    }
}

package com.syntaxtype.demo.features.statistics.service;

import com.syntaxtype.demo.features.statistics.dto.AnalyticsProgressDTO;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * What the PDF report shows for one filter (SRS T4.1): the Pre-Test to
 * Post-Test progress, the sessions by game and mode, and Bug Smasher's missed
 * bugs by kind, in the order AnalyticsReportPdf lays them out.
 */
public record AnalyticsReport(
        AnalyticsFilter filter,
        LocalDateTime generatedAt,
        String timeZone,
        List<AnalyticsProgressDTO> progress,
        List<SessionLine> sessions,
        Map<String, Integer> missedBugs) {

    /** The sessions of one mode in one game. */
    public record SessionLine(String game, String mode, int sessions, int students, double avgAccuracy, double avgScore) {
    }
}

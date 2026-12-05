package com.syntaxtype.demo.features.statistics.dto;

import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

/**
 * The filters the analytics exports take (SRS T4.1, OI-07): ?classId=&from=&to=.
 * Every one is optional. from and to are days, yyyy-MM-dd, both included.
 */
public record AnalyticsQuery(
        Long classId,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
}

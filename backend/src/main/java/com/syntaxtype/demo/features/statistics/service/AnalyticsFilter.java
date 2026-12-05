package com.syntaxtype.demo.features.statistics.service;

import com.syntaxtype.demo.features.user.entity.User;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Set;

/**
 * Which sessions an analytics export covers (SRS T4.1): one class's students,
 * or everyone when {@code userIds} is null, played on the days from {@code from}
 * to {@code to}, both included, either open. Days are in the server's time
 * zone, the zone the exports write their times in.
 */
public record AnalyticsFilter(Long classId, String className, Set<Long> userIds, LocalDate from, LocalDate to) {

    public static final AnalyticsFilter EVERYTHING = new AnalyticsFilter(null, null, null, null, null);

    public boolean includesUser(Long userId) {
        return userIds == null || (userId != null && userIds.contains(userId));
    }

    public boolean includesDay(LocalDateTime at) {
        if (from == null && to == null) return true;
        if (at == null) return false;
        LocalDate day = at.toLocalDate();
        return (from == null || !day.isBefore(from)) && (to == null || !day.isAfter(to));
    }

    public boolean includes(User user, LocalDateTime at) {
        return includesUser(user != null ? user.getUserId() : null) && includesDay(at);
    }

    public boolean includes(User user, Instant at) {
        return includes(user, at != null ? LocalDateTime.ofInstant(at, ZoneId.systemDefault()) : null);
    }
}

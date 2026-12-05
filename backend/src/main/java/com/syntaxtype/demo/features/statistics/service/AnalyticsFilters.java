package com.syntaxtype.demo.features.statistics.service;

import com.syntaxtype.demo.core.enums.Role;
import com.syntaxtype.demo.features.classroom.dto.ClassroomDTO;
import com.syntaxtype.demo.features.classroom.entity.Classroom;
import com.syntaxtype.demo.features.classroom.repository.ClassEnrollmentRepository;
import com.syntaxtype.demo.features.classroom.repository.ClassroomRepository;
import com.syntaxtype.demo.features.classroom.service.ClassroomService;
import com.syntaxtype.demo.features.statistics.dto.AnalyticsQuery;
import com.syntaxtype.demo.features.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Turns an export's ?classId=&from=&to= into the sessions it covers. Without a
 * class, an export covers every student, as it always has. A class must be the
 * teacher's own; an admin may pick any.
 */
@Service
@RequiredArgsConstructor
public class AnalyticsFilters {

    private final ClassroomService classroomService;
    private final ClassroomRepository classroomRepository;
    private final ClassEnrollmentRepository enrollmentRepository;

    public AnalyticsFilter resolve(AnalyticsQuery query, User user) {
        if (query.from() != null && query.to() != null && query.from().isAfter(query.to())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The start date is after the end date.");
        }
        if (query.classId() == null) {
            return new AnalyticsFilter(null, null, null, query.from(), query.to());
        }
        Classroom classroom = classroomService.requireOwnedClassroom(query.classId(), user);
        Set<Long> members = enrollmentRepository.findWithStudentsByClassroom(classroom).stream()
                .map(e -> e.getStudent().getUser().getUserId())
                .collect(Collectors.toUnmodifiableSet());
        return new AnalyticsFilter(classroom.getClassroomId(), classroom.getName(), members, query.from(), query.to());
    }

    /** The classes the user can filter by: every class for an admin, a teacher's own otherwise. */
    public List<ClassroomDTO> cohorts(User user) {
        if (user.getUserRole() != Role.ADMIN) return classroomService.findMyClasses(user);
        return classroomRepository.findAll().stream()
                .sorted(Comparator.comparing(Classroom::getName, String.CASE_INSENSITIVE_ORDER))
                .map(classroomService::convertToDTO)
                .toList();
    }
}

package com.syntaxtype.demo.features.statistics.service;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.syntaxtype.demo.core.util.CsvExport;
import com.syntaxtype.demo.features.statistics.dto.AnalyticsProgressDTO;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Lays out the teacher dashboard's PDF report (SRS T4.1): what it covers, then
 * the Pre-Test to Post-Test progress by game, the sessions by game and mode,
 * Bug Smasher's missed bugs by kind, and each student's best Pre-Test and
 * Post-Test. Times are day first, as in the CSV exports.
 *
 * The text is set in Helvetica, one of the fonts every PDF reader has, so the
 * file embeds none; it covers Western European letters (Windows-1252), which a
 * name in another script would fall outside of.
 */
@Component
public class AnalyticsReportPdf {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final Color HEADER_FILL = new Color(0xF3, 0xE3, 0xE9);

    public byte[] render(AnalyticsReport report) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 40, 40, 40, 40);
        PdfWriter.getInstance(doc, out);
        doc.addTitle("SyntaxType study report");
        doc.addCreator("SyntaxType");
        doc.open();

        doc.add(new Paragraph("SyntaxType study report", font(18, Font.BOLD)));
        doc.add(new Paragraph("Class: " + scope(report.filter()), font(10, Font.NORMAL)));
        doc.add(new Paragraph("Days: " + days(report.filter()), font(10, Font.NORMAL)));
        doc.add(new Paragraph("Generated: " + CsvExport.time(report.generatedAt())
                + " (" + report.timeZone() + ", the time zone of the days above)", font(10, Font.NORMAL)));

        progress(doc, report.progress());
        sessions(doc, report.sessions());
        missedBugs(doc, report.missedBugs());
        students(doc, report.progress());

        doc.close();
        return out.toByteArray();
    }

    static String scope(AnalyticsFilter f) {
        if (f.classId() == null) return "all students";
        int n = f.userIds().size();
        return f.className() + " (" + n + (n == 1 ? " student)" : " students)");
    }

    static String days(AnalyticsFilter f) {
        if (f.from() == null && f.to() == null) return "all";
        if (f.to() == null) return "from " + DAY.format(f.from());
        if (f.from() == null) return "up to " + DAY.format(f.to());
        return DAY.format(f.from()) + " to " + DAY.format(f.to());
    }

    private void progress(Document doc, List<AnalyticsProgressDTO> games) {
        heading(doc, "Pre-Test to Post-Test progress",
                "Averages over the students with both a Pre-Test and a Post-Test in a game, best attempt each.");
        PdfPTable t = table(new float[] {3.2f, 1.4f, 1.4f, 1.4f, 1.4f, 1.4f, 1.4f},
                "Game", "Students", "Pre accuracy", "Post accuracy", "Change (pp)", "Pre score", "Post score");
        for (AnalyticsProgressDTO g : games) {
            boolean any = g.getStudentsAssessed() > 0;
            t.addCell(text(g.getLabel()));
            t.addCell(number(Integer.toString(g.getStudentsAssessed())));
            t.addCell(number(any ? percent(g.getAvgPrePercent()) : "-"));
            t.addCell(number(any ? percent(g.getAvgPostPercent()) : "-"));
            t.addCell(number(any ? signed(g.getAvgImprovementPercent()) : "-"));
            t.addCell(number(any ? one(g.getAvgPreScore()) : "-"));
            t.addCell(number(any ? one(g.getAvgPostScore()) : "-"));
        }
        doc.add(t);
    }

    private void sessions(Document doc, List<AnalyticsReport.SessionLine> lines) {
        heading(doc, "Sessions", "Every saved Pre-Test, Practice round and Post-Test in the study games.");
        if (lines.isEmpty()) {
            doc.add(note("No sessions."));
            return;
        }
        PdfPTable t = table(new float[] {3.2f, 1.6f, 1.3f, 1.3f, 1.6f, 1.4f},
                "Game", "Mode", "Sessions", "Students", "Avg accuracy", "Avg score");
        for (AnalyticsReport.SessionLine l : lines) {
            t.addCell(text(l.game()));
            t.addCell(text(l.mode()));
            t.addCell(number(Integer.toString(l.sessions())));
            t.addCell(number(Integer.toString(l.students())));
            t.addCell(number(percent(l.avgAccuracy())));
            t.addCell(number(one(l.avgScore())));
        }
        doc.add(t);
    }

    private void missedBugs(Document doc, Map<String, Integer> missed) {
        heading(doc, "Bug Smasher: missed bugs by kind", "Bugs that fell without being fixed, over all its sessions.");
        if (missed.values().stream().allMatch(n -> n == 0)) {
            doc.add(note("No missed bugs recorded."));
            return;
        }
        PdfPTable t = table(new float[] {4f, 1.4f}, "Kind of bug", "Missed");
        missed.forEach((kind, n) -> {
            t.addCell(text(kind));
            t.addCell(number(Integer.toString(n)));
        });
        doc.add(t);
    }

    private void students(Document doc, List<AnalyticsProgressDTO> games) {
        heading(doc, "Students", "Each student's best Pre-Test and Post-Test accuracy in each game.");
        PdfPTable t = table(new float[] {2.6f, 2.8f, 1.6f, 1.2f, 1.2f, 1.3f},
                "Game", "Student", "Section", "Pre", "Post", "Change (pp)");
        int rows = 0;
        for (AnalyticsProgressDTO g : games) {
            for (AnalyticsProgressDTO.StudentRow r : g.getRows()) {
                t.addCell(text(g.getLabel()));
                t.addCell(text(r.getName().isBlank() ? r.getUsername() : r.getName()));
                t.addCell(text(r.getSection()));
                t.addCell(number(r.getPrePercent() != null ? r.getPrePercent() + "%" : "-"));
                t.addCell(number(r.getPostPercent() != null ? r.getPostPercent() + "%" : "-"));
                t.addCell(number(r.getImprovementPercent() != null ? signed(r.getImprovementPercent()) : "-"));
                rows++;
            }
        }
        if (rows == 0) doc.add(note("No Pre-Test or Post-Test."));
        else doc.add(t);
    }

    private static void heading(Document doc, String title, String about) {
        Paragraph h = new Paragraph(title, font(13, Font.BOLD));
        h.setSpacingBefore(16);
        doc.add(h);
        doc.add(note(about));
    }

    private static Paragraph note(String text) {
        Paragraph p = new Paragraph(text, font(9, Font.ITALIC));
        p.setSpacingAfter(4);
        return p;
    }

    private static PdfPTable table(float[] widths, String... headers) {
        PdfPTable t = new PdfPTable(widths);
        t.setWidthPercentage(100);
        t.setHeaderRows(1);
        t.setSpacingBefore(4);
        for (String h : headers) {
            PdfPCell c = new PdfPCell(new Phrase(h, font(9, Font.BOLD)));
            c.setBackgroundColor(HEADER_FILL);
            c.setPadding(4);
            t.addCell(c);
        }
        return t;
    }

    private static PdfPCell text(String value) {
        PdfPCell c = new PdfPCell(new Phrase(value == null ? "" : value, font(9, Font.NORMAL)));
        c.setPadding(4);
        return c;
    }

    private static PdfPCell number(String value) {
        PdfPCell c = text(value);
        c.setHorizontalAlignment(Element.ALIGN_RIGHT);
        return c;
    }

    // Font is mutable, so each use gets its own rather than sharing one
    // between reports built at the same time.
    private static Font font(float size, int style) {
        return new Font(Font.HELVETICA, size, style);
    }

    private static String one(double v) {
        return String.format(Locale.ROOT, "%.1f", v);
    }

    private static String percent(double v) {
        return one(v) + "%";
    }

    private static String signed(double v) {
        return (v > 0 ? "+" : "") + one(v);
    }

    private static String signed(int v) {
        return (v > 0 ? "+" : "") + v;
    }
}

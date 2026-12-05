import React, { useState } from 'react';
import { Alert, Button, Card, CardContent, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import {
    CSV_EXPORTS,
    NO_FILTERS,
    PDF_REPORT,
    analyticsQuery,
    datesError,
    exportFileName,
    isFiltered,
} from '../data/analyticsFilters';
import { downloadFile } from '../data/analyticsApi';

const outlined = { borderColor: 'primary.main', color: 'primary.main', textTransform: 'none' };

function caption(timeZone) {
    const days = timeZone
        ? `Dates are whole days in ${timeZone}, the time zone of the exports' times. They narrow`
        : 'Dates narrow';
    return `${days} the progress below, the PDF and the CSVs. The class averages, the roster and the Students CSV show all-time figures.`;
}

/**
 * Picks a class and a range of days (SRS T4.1) and downloads the CSVs and the
 * PDF report for them. The filters live in the page, which narrows its roster
 * and progress by them too.
 */
export default function AnalyticsReportBar({ filters, onChange, cohorts, timeZone }) {
    const [busy, setBusy] = useState(null);
    const [error, setError] = useState(null);
    const badDates = datesError(filters);
    const className = cohorts.find((c) => String(c.classroomId) === filters.classId)?.name;

    const change = (patch) => {
        setError(null);
        onChange({ ...filters, ...patch });
    };

    const download = async (item) => {
        setBusy(item.key);
        setError(null);
        try {
            await downloadFile(`${item.path}${analyticsQuery(filters, item)}`, exportFileName(item, filters, className));
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(null);
        }
    };

    const button = (item, variant, icon) => (
        <Tooltip key={item.key} title={item.about}>
            <span>
                <Button
                    variant={variant}
                    startIcon={icon}
                    disabled={Boolean(busy || badDates)}
                    aria-busy={busy === item.key}
                    onClick={() => download(item)}
                    sx={variant === 'outlined' ? outlined : { textTransform: 'none' }}
                >
                    {busy === item.key ? 'Preparing…' : item.label}
                </Button>
            </span>
        </Tooltip>
    );

    return (
        <Card sx={{ mb: 4 }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
                <Typography variant="h5" sx={{ color: 'text.primary', mb: 2 }}>
                    Filter and export
                </Typography>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-start' }}>
                    <TextField
                        select
                        size="small"
                        label="Class"
                        value={filters.classId}
                        onChange={(e) => change({ classId: e.target.value })}
                        helperText={cohorts.length ? ' ' : 'No classes yet'}
                        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                        sx={{ minWidth: 240 }}
                    >
                        <MenuItem value="">All students</MenuItem>
                        {cohorts.map((c) => (
                            <MenuItem key={c.classroomId} value={String(c.classroomId)}>
                                {c.name} ({c.studentCount})
                            </MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        type="date"
                        size="small"
                        label="From"
                        value={filters.from}
                        onChange={(e) => change({ from: e.target.value })}
                        helperText=" "
                        sx={{ width: { md: 190 } }}
                        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: filters.to || undefined } }}
                    />
                    <TextField
                        type="date"
                        size="small"
                        label="To"
                        value={filters.to}
                        onChange={(e) => change({ to: e.target.value })}
                        error={Boolean(badDates)}
                        helperText={badDates || ' '}
                        sx={{ width: { md: 190 } }}
                        slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: filters.from || undefined } }}
                    />
                    <Button onClick={() => change(NO_FILTERS)} disabled={!isFiltered(filters)} sx={{ textTransform: 'none', alignSelf: { md: 'flex-start' } }}>
                        Clear
                    </Button>
                </Stack>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {caption(timeZone)}
                </Typography>
                <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} sx={{ mt: 2 }}>
                    {button(PDF_REPORT, 'contained', <PictureAsPdfIcon />)}
                    {CSV_EXPORTS.map((item) => button(item, 'outlined', <DownloadIcon />))}
                </Stack>
                {error && (
                    <Alert severity="error" onClose={() => setError(null)} sx={{ mt: 2 }}>
                        {error}
                    </Alert>
                )}
            </CardContent>
        </Card>
    );
}

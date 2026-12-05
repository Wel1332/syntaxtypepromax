import { authFetch } from '../../../shared/api/authFetch';

async function reason(res, fallback) {
    const body = await res.json().catch(() => null);
    if (body?.message) return body.message;
    if (res.status === 401 || res.status === 403) return `${fallback} Make sure you are signed in as a teacher.`;
    return `${fallback} Try again.`;
}

async function request(path, fallback) {
    let res;
    try {
        res = await authFetch(path);
    } catch {
        throw new Error("Couldn't reach the server. Try again.");
    }
    if (!res.ok) throw new Error(await reason(res, fallback));
    return res;
}

/** The classes the dashboard can filter by, and the time zone its days are in. */
export async function fetchCohorts() {
    const res = await request('/api/analytics/cohorts', "Couldn't load your classes.");
    const body = await res.json();
    return {
        timeZone: body?.timeZone || null,
        cohorts: Array.isArray(body?.cohorts) ? body.cohorts : [],
    };
}

/** Fetches an export with the user's token and saves it under filename. */
export async function downloadFile(path, filename) {
    const res = await request(path, 'Export failed.');
    const url = window.URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Revoked on the next task: revoking in the same one can cancel the save in some browsers.
    setTimeout(() => window.URL.revokeObjectURL(url), 0);
}

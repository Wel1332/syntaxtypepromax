import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { API_BASE } from '../../../shared/api/client';
import { getAuthToken } from '../../../shared/auth/AuthUtils';
import { getUserId, getUserRole } from '../../../shared/auth/JwtUtils';
import { isFilled } from '../../../shared/auth/profileCompleteness';

import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import PersonIcon from '@mui/icons-material/Person';
import SchoolIcon from '@mui/icons-material/School';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import SaveIcon from '@mui/icons-material/Save';
import AuthCard from '../../auth/components/AuthCard';
import IconTextField from '../../auth/components/IconTextField';

const TeacherDetailsForm = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [userId, setUserId] = useState(null);
    const [userRole, setUserRole] = useState(null);

    // States for Teacher entity fields
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [institution, setInstitution] = useState('');
    const [subject, setSubject] = useState('');

    const [message, setMessage] = useState({ text: '', type: '' });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({}); // State to hold validation errors

    useEffect(() => {
        const token = getAuthToken();
        if (token) {
            const id = getUserId(token);
            const role = getUserRole(token);
            setUserId(id);
            setUserRole(role);

            if (role !== 'TEACHER' || !id) {
                // If not a teacher or no ID, redirect to dashboard
                // This could happen if a non-teacher somehow lands here
                navigate('/dashboard');
            }
        } else {
            // No token, redirect to login
            navigate('/login');
        }
    }, [navigate]);

    const validateForm = () => {
        let tempErrors = {};
        if (!isFilled(firstName)) tempErrors.firstName = "First Name is required.";
        if (!isFilled(lastName)) tempErrors.lastName = "Last Name is required.";
        if (!isFilled(institution)) tempErrors.institution = "Institution is required.";
        if (!isFilled(subject)) tempErrors.subject = "Subject is required.";
        setErrors(tempErrors);
        return Object.keys(tempErrors).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage({ text: '', type: '' });

        if (!validateForm()) {
            return; // Stop if validation fails
        }

        setLoading(true);

        if (!userId) {
            setMessage({ text: 'User ID not found. Please log in again.', type: 'error' });
            setLoading(false);
            return;
        }

        try {
            const token = getAuthToken();
            await axios.post(`${API_BASE}/api/teachers?userId=${userId}`, {
                firstName,
                lastName,
                institution,
                subject
            }, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setMessage({ text: 'Teacher details saved successfully!', type: 'success' });
            // Redirect to dashboard or a 'from' location if available
            const from = location.state?.from?.pathname || '/dashboard';
            setTimeout(() => navigate(from, { replace: true }), 2000);

        } catch (error) {
            console.error('Error saving teacher details:', error);
            let errorMessage = 'Failed to save teacher details. Please try again.';
            if (error.response && error.response.data) {
                errorMessage = error.response.data.message || error.response.data.error || JSON.stringify(error.response.data);
            }
            setMessage({ text: errorMessage, type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    if (userRole === null) { // Still determining user role
        return (
            <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CircularProgress />
                <Typography sx={{ ml: 2, color: 'text.primary' }}>Loading...</Typography>
            </Box>
        );
    }

    return (
        <AuthCard
            title="Complete your"
            highlight="profile"
            subtitle="So your students know who is teaching them."
            maxWidth={520}
        >
            {message.text && (
                <Alert severity={message.type === 'success' ? 'success' : 'error'} sx={{ width: '100%' }}>
                    {message.text}
                </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate sx={{ width: '100%' }}>
                <Stack spacing={2}>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                        <IconTextField
                            icon={PersonIcon}
                            id="firstName"
                            name="firstName"
                            label="First Name"
                            autoComplete="given-name"
                            autoFocus
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            error={!!errors.firstName}
                            helperText={errors.firstName}
                        />
                        <IconTextField
                            icon={PersonIcon}
                            id="lastName"
                            name="lastName"
                            label="Last Name"
                            autoComplete="family-name"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            error={!!errors.lastName}
                            helperText={errors.lastName}
                        />
                    </Stack>
                    <IconTextField
                        icon={SchoolIcon}
                        id="institution"
                        name="institution"
                        label="Institution/School"
                        autoComplete="organization"
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        error={!!errors.institution}
                        helperText={errors.institution}
                    />
                    <IconTextField
                        icon={MenuBookIcon}
                        id="subject"
                        name="subject"
                        label="Subject Taught"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        error={!!errors.subject}
                        helperText={errors.subject}
                    />
                    <Button
                        type="submit"
                        fullWidth
                        variant="contained"
                        color="primary"
                        size="large"
                        disabled={loading}
                        startIcon={loading ? null : <SaveIcon />}
                        sx={{ py: 1.5, fontSize: '1rem', mt: 1 }}
                    >
                        {loading ? <CircularProgress size={24} color="inherit" /> : 'Save Details'}
                    </Button>
                </Stack>
            </Box>
        </AuthCard>
    );
};

export default TeacherDetailsForm;
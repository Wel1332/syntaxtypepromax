import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { API_BASE } from '../../../shared/api/client';
import { getAuthToken } from '../../../shared/auth/AuthUtils';
import { getUserId, getUserRole } from '../../../shared/auth/JwtUtils';
import { isFilled } from '../../../shared/auth/profileCompleteness';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import PersonIcon from '@mui/icons-material/Person';
import EmailIcon from '@mui/icons-material/Email';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import StairsIcon from '@mui/icons-material/Stairs';
import ClassIcon from '@mui/icons-material/Class';
import GroupsIcon from '@mui/icons-material/Groups';
import SaveIcon from '@mui/icons-material/Save';
import AuthCard from '../components/AuthCard';
import IconTextField from '../components/IconTextField';

const StudentDetailsForm = () => {
    const navigate = useNavigate();
    const [userId, setUserId] = useState(null);
    const [userRole, setUserRole] = useState(null);

    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [universityEmail, setUniversityEmail] = useState('');
    const [course, setCourse] = useState('');
    const [yearLevel, setYearLevel] = useState('');
    const [className, setClassName] = useState('');
    const [section, setSection] = useState('');

    const [message, setMessage] = useState({ text: '', type: '' });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        const token = getAuthToken();
        if (token) {
            const id = getUserId(token);
            const role = getUserRole(token);
            setUserId(id);
            setUserRole(role);

            if (role !== 'STUDENT' || !id) {
                navigate('/dashboard');
            }
        } else {
            navigate('/login');
        }
    }, [navigate]);

    const validateForm = () => {
        let tempErrors = {};
        if (!isFilled(firstName)) tempErrors.firstName = "First Name is required.";
        if (!isFilled(lastName)) tempErrors.lastName = "Last Name is required.";
        if (!isFilled(universityEmail)) tempErrors.universityEmail = "University Email is required.";
        if (!isFilled(course)) tempErrors.course = "Course is required.";
        if (!isFilled(yearLevel)) tempErrors.yearLevel = "Year Level is required.";
        if (!isFilled(className)) tempErrors.className = "Class Name is required.";
        if (!isFilled(section)) tempErrors.section = "Section is required.";
        setErrors(tempErrors);
        return Object.keys(tempErrors).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage({ text: '', type: '' });

        if (!validateForm()) {
            return;
        }

        setLoading(true);

        if (!userId) {
            setMessage({ text: 'User ID not found. Please log in again.', type: 'error' });
            setLoading(false);
            return;
        }

        try {
            const token = getAuthToken();
            await axios.post(`${API_BASE}/api/students?userId=${userId}`, {
                firstName,
                lastName,
                universityEmail,
                course,
                yearLevel,
                className,
                section
            }, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            setMessage({ text: 'Student details saved successfully!', type: 'success' });
            setTimeout(() => navigate('/dashboard'), 2000);
        } catch (error) {
            console.error('Error saving student details:', error);
            let errorMessage = 'Failed to save student details. Please try again.';
            if (error.response && error.response.data) {
                errorMessage = error.response.data.message || error.response.data.error || JSON.stringify(error.response.data);
            }
            setMessage({ text: errorMessage, type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    if (userRole === null) {
        return (
            <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CircularProgress />
                <Typography sx={{ ml: 2, color: 'text.primary' }}>Loading...</Typography>
            </Box>
        );
    }

    const pair = { direction: { xs: 'column', sm: 'row' }, spacing: 2 };

    return (
        <AuthCard
            title="Complete your"
            highlight="profile"
            subtitle="A few details so your teacher can find you in class."
            maxWidth={560}
        >
            {message.text && (
                <Alert severity={message.type === 'success' ? 'success' : 'error'} sx={{ width: '100%' }}>
                    {message.text}
                </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate sx={{ width: '100%' }}>
                <Stack spacing={2}>
                    <Stack {...pair}>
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
                        icon={EmailIcon}
                        id="universityEmail"
                        name="universityEmail"
                        label="University Email"
                        type="email"
                        autoComplete="email"
                        value={universityEmail}
                        onChange={(e) => setUniversityEmail(e.target.value)}
                        error={!!errors.universityEmail}
                        helperText={errors.universityEmail}
                    />
                    <Stack {...pair}>
                        <IconTextField
                            icon={MenuBookIcon}
                            id="course"
                            name="course"
                            label="Course"
                            value={course}
                            onChange={(e) => setCourse(e.target.value)}
                            error={!!errors.course}
                            helperText={errors.course}
                        />
                        <IconTextField
                            icon={StairsIcon}
                            id="yearLevel"
                            name="yearLevel"
                            label="Year Level"
                            value={yearLevel}
                            onChange={(e) => setYearLevel(e.target.value)}
                            error={!!errors.yearLevel}
                            helperText={errors.yearLevel}
                        />
                    </Stack>
                    <Stack {...pair}>
                        <IconTextField
                            icon={ClassIcon}
                            id="className"
                            name="className"
                            label="Class Name"
                            value={className}
                            onChange={(e) => setClassName(e.target.value)}
                            error={!!errors.className}
                            helperText={errors.className}
                        />
                        <IconTextField
                            icon={GroupsIcon}
                            id="section"
                            name="section"
                            label="Section"
                            value={section}
                            onChange={(e) => setSection(e.target.value)}
                            error={!!errors.section}
                            helperText={errors.section}
                        />
                    </Stack>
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

export default StudentDetailsForm;

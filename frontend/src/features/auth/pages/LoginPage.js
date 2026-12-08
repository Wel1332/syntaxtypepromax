import React, { useState } from 'react';
import axios from 'axios';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { setAuthToken } from '../../../shared/auth/AuthUtils';
import { getUserId, getUserRole } from '../../../shared/auth/JwtUtils';
import { isStudentProfileComplete } from '../../../shared/auth/profileCompleteness';
import {
    Box,
    Stack,
    Typography,
    TextField,
    Button,
    Alert,
    CircularProgress,
    InputAdornment,
    IconButton,
} from '@mui/material';
import EmailIcon from '@mui/icons-material/Email';
import LockIcon from '@mui/icons-material/Lock';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import LoginIcon from '@mui/icons-material/Login';

import { API_BASE } from '../../../shared/api/client';
import AuthCard from '../components/AuthCard';

const LoginPage = () => {

    // After a password change, /change-password sends people back here with
    // their email and a notice, so they only need to type the new password.
    const location = useLocation();
    const returnedEmail = location.state?.email || '';
    const notice = location.state?.notice;

    const [email, setEmail] = useState(returnedEmail);
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [message, setMessage] = useState(notice ? { text: notice, type: 'success' } : { text: '', type: '' });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});
    const navigate = useNavigate();

    const validateForm = () => {
        const tempErrors = {};
        if (!email) tempErrors.email = 'Email is required.';
        if (!password) tempErrors.password = 'Password is required.';
        setErrors(tempErrors);
        return Object.keys(tempErrors).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage({ text: '', type: '' });
        if (!validateForm()) return;
        setLoading(true);

        try {
            const response = await axios.post(`${API_BASE}/api/auth/login`, { email, password });
            const token = response.data.token;

            if (token) {
                setAuthToken(token);
                const userId = getUserId(token);
                const userRole = getUserRole(token);
                sessionStorage.setItem('token', token);
                sessionStorage.setItem('userId', userId);
                sessionStorage.setItem('role', userRole);

                if (userRole === 'STUDENT' && userId) {
                    try {
                        const studentDetailsResponse = await axios.get(
                            `${API_BASE}/api/students/user/${userId}`,
                            { headers: { Authorization: `Bearer ${token}` } }
                        );
                        const studentData = studentDetailsResponse.data;
                        if (!isStudentProfileComplete(studentData)) {
                            setMessage({ text: 'Please complete your student profile.', type: 'info' });
                            navigate('/student-details-form');
                        } else {
                            setMessage({ text: 'Login successful!', type: 'success' });
                            navigate('/dashboard');
                        }
                    } catch (studentError) {
                        if (studentError.response?.status === 404) {
                            setMessage({ text: 'Please complete your student profile.', type: 'info' });
                            navigate('/student-details-form');
                        } else {
                            setMessage({
                                text: 'Login successful, but profile check failed. Proceeding to dashboard.',
                                type: 'warning',
                            });
                            navigate('/dashboard');
                        }
                    }
                } else {
                    setMessage({ text: 'Login successful!', type: 'success' });
                    navigate('/dashboard');
                }
            } else {
                setMessage({ text: 'Login successful, but no token received.', type: 'error' });
            }
        } catch (error) {
            console.error('Login error:', error);
            let errorMessage = 'Login failed. Please check your credentials.';
            if (error.response?.data) {
                const data = error.response.data;
                if (typeof data === 'object' && data !== null) {
                    errorMessage = data.message || data.error || JSON.stringify(data);
                } else {
                    errorMessage = data;
                }
            } else if (error.message) {
                errorMessage = error.message;
            }
            setMessage({ text: errorMessage, type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthCard title="Welcome" highlight="back" subtitle="Sign in to keep climbing the leaderboard.">
            {message.text && (
                <Alert severity={message.type || 'info'} sx={{ width: '100%' }}>
                    {message.text}
                </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate sx={{ width: '100%' }}>
                <Stack spacing={2}>
                    <TextField
                        fullWidth
                        required
                        id="email"
                        label="Email"
                        name="email"
                        autoComplete="email"
                        autoFocus={!returnedEmail}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        error={!!errors.email}
                        helperText={errors.email}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <EmailIcon sx={{ color: 'primary.main' }} />
                                </InputAdornment>
                            ),
                        }}
                    />
                    <TextField
                        fullWidth
                        required
                        name="password"
                        label="Password"
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        autoComplete="current-password"
                        autoFocus={!!returnedEmail}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        error={!!errors.password}
                        helperText={errors.password}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <LockIcon sx={{ color: 'primary.main' }} />
                                </InputAdornment>
                            ),
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        onClick={() => setShowPassword((s) => !s)}
                                        edge="end"
                                        size="small"
                                        aria-label="toggle password visibility"
                                    >
                                        {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                                    </IconButton>
                                </InputAdornment>
                            ),
                        }}
                    />
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: '-4px !important' }}>
                        <Typography
                            component={RouterLink}
                            to="/change-password"
                            variant="body2"
                            sx={{
                                color: 'primary.main',
                                fontWeight: 600,
                                textDecoration: 'none',
                                '&:hover': { textDecoration: 'underline' },
                            }}
                        >
                            Change password
                        </Typography>
                    </Box>
                    <Button
                        type="submit"
                        fullWidth
                        variant="contained"
                        color="primary"
                        size="large"
                        disabled={loading}
                        startIcon={loading ? null : <LoginIcon />}
                        sx={{ py: 1.5, fontSize: '1rem', mt: 1 }}
                    >
                        {loading ? <CircularProgress size={24} color="inherit" /> : 'Sign In'}
                    </Button>
                </Stack>
            </Box>

            <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
                New to SyntaxType?{' '}
                <Box
                    component={RouterLink}
                    to="/register"
                    sx={{
                        color: 'primary.main',
                        fontWeight: 700,
                        textDecoration: 'none',
                        '&:hover': { textDecoration: 'underline' },
                    }}
                >
                    Create an account →
                </Box>
            </Typography>
        </AuthCard>
    );
};

export default LoginPage;

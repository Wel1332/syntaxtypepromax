import React, { useState } from 'react';
import axios from 'axios';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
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
import PersonIcon from '@mui/icons-material/Person';
import EmailIcon from '@mui/icons-material/Email';
import LockIcon from '@mui/icons-material/Lock';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import AppRegistrationIcon from '@mui/icons-material/AppRegistration';
import { API_BASE } from '../../../shared/api/client';
import AuthCard from '../components/AuthCard';

const RegisterPage = () => {

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const [message, setMessage] = useState({ text: '', type: '' });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});
    const navigate = useNavigate();

    const validateForm = () => {
        let tempErrors = {};
        if (!username) tempErrors.username = 'Username is required.';
        if (!email) tempErrors.email = 'Email is required.';
        if (!password) tempErrors.password = 'Password is required.';
        if (!confirmPassword) tempErrors.confirmPassword = 'Confirm Password is required.';
        if (password && confirmPassword && password !== confirmPassword) {
            tempErrors.confirmPassword = 'Passwords do not match.';
        }
        setErrors(tempErrors);
        return Object.keys(tempErrors).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage({ text: '', type: '' });
        if (!validateForm()) return;
        setLoading(true);

        try {
            await axios.post(`${API_BASE}/api/auth/register/student`, {
                username,
                email,
                password,
            });
            setMessage({ text: 'Registration successful! Redirecting to login…', type: 'success' });
            setTimeout(() => navigate('/login'), 1800);
        } catch (error) {
            console.error('Registration error:', error);
            let errorMessage = 'Registration failed. Please try again.';
            if (error.response && error.response.data) {
                if (typeof error.response.data === 'object' && error.response.data !== null) {
                    errorMessage =
                        error.response.data.message ||
                        error.response.data.error ||
                        JSON.stringify(error.response.data);
                } else {
                    errorMessage = error.response.data;
                }
            } else if (error.message) {
                errorMessage = error.message;
            }
            if (error.response && error.response.status === 409) {
                errorMessage = errorMessage.includes('username')
                    ? 'Username already exists.'
                    : errorMessage.includes('email')
                    ? 'Email already exists.'
                    : 'Username or email already exists.';
            }
            setMessage({ text: errorMessage, type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthCard title="Join the" highlight="squad" subtitle="Create a free account and start climbing the board." maxWidth={480} mirrored>
            {message.text && (
                <Alert
                    severity={message.type === 'success' ? 'success' : 'error'}
                    sx={{ width: '100%' }}
                >
                    {message.text}
                </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate sx={{ width: '100%' }}>
                <Stack spacing={2}>
                    <TextField
                        fullWidth
                        required
                        id="username"
                        label="Username"
                        name="username"
                        autoComplete="username"
                        autoFocus
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        error={!!errors.username}
                        helperText={errors.username}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <PersonIcon sx={{ color: 'primary.main' }} />
                                </InputAdornment>
                            ),
                        }}
                    />
                    <TextField
                        fullWidth
                        required
                        id="email"
                        label="Email"
                        name="email"
                        autoComplete="email"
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
                        autoComplete="new-password"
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
                    <TextField
                        fullWidth
                        required
                        name="confirmPassword"
                        label="Confirm Password"
                        type={showConfirm ? 'text' : 'password'}
                        id="confirmPassword"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        error={!!errors.confirmPassword}
                        helperText={errors.confirmPassword}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <LockIcon sx={{ color: 'primary.main' }} />
                                </InputAdornment>
                            ),
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        onClick={() => setShowConfirm((s) => !s)}
                                        edge="end"
                                        size="small"
                                        aria-label="toggle confirm password visibility"
                                    >
                                        {showConfirm ? <VisibilityOffIcon /> : <VisibilityIcon />}
                                    </IconButton>
                                </InputAdornment>
                            ),
                        }}
                    />
                    <Button
                        type="submit"
                        fullWidth
                        variant="contained"
                        color="primary"
                        size="large"
                        disabled={loading}
                        startIcon={loading ? null : <AppRegistrationIcon />}
                        sx={{ py: 1.5, fontSize: '1rem', mt: 1 }}
                    >
                        {loading ? <CircularProgress size={24} color="inherit" /> : 'Create Account'}
                    </Button>
                </Stack>
            </Box>

            <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
                Already have an account?{' '}
                <Box
                    component={RouterLink}
                    to="/login"
                    sx={{
                        color: 'primary.main',
                        fontWeight: 700,
                        textDecoration: 'none',
                        '&:hover': { textDecoration: 'underline' },
                    }}
                >
                    Sign in →
                </Box>
            </Typography>
        </AuthCard>
    );
};

export default RegisterPage;

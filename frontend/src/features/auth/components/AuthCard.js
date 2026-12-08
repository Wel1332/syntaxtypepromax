import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Card, CardContent, Stack, Typography, useTheme } from '@mui/material';

const gradientText = {
    background: 'linear-gradient(90deg, #C8456D 0%, #E78AAC 50%, #FFC700 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
    display: 'inline-block',
};

const glow = (color, size, blur, opacity) => ({
    content: '""',
    position: 'absolute',
    width: size,
    height: size,
    borderRadius: '50%',
    background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
    opacity,
    filter: `blur(${blur}px)`,
});

/**
 * The look the sign-in, sign-up and profile pages share: a glowing backdrop,
 * a card with the logo, and a heading whose `highlight` word is in the brand
 * gradient. `mirrored` puts the pink glow top left instead of top right.
 */
export default function AuthCard({ title, highlight, subtitle, maxWidth = 440, mirrored = false, children }) {
    const isDark = useTheme().palette.mode === 'dark';
    const [pinkSide, goldSide] = mirrored ? ['left', 'right'] : ['right', 'left'];

    return (
        <Box
            sx={{
                bgcolor: 'background.default',
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                overflow: 'hidden',
                px: 2,
                py: 6,
                '&::before': { ...glow('#C8456D', 400, 24, isDark ? 0.3 : 0.18), top: -150, [pinkSide]: -150 },
                '&::after': { ...glow('#FFC700', 460, 28, isDark ? 0.22 : 0.14), bottom: -180, [goldSide]: -180 },
            }}
        >
            <Card sx={{ width: '100%', maxWidth, position: 'relative', zIndex: 1 }}>
                <CardContent sx={{ p: { xs: 3, sm: 5 } }}>
                    <Stack spacing={3} alignItems="center">
                        <Box component={RouterLink} to="/" sx={{ display: 'block', lineHeight: 0 }}>
                            <Box
                                component="img"
                                src="/images/syntaxtypelogo1.png"
                                alt="SyntaxType"
                                sx={{
                                    width: 240,
                                    maxWidth: '100%',
                                    height: 'auto',
                                    imageRendering: 'pixelated',
                                    filter: 'drop-shadow(0 4px 0 rgba(0,0,0,0.35))',
                                }}
                            />
                        </Box>

                        <Stack spacing={0.5} alignItems="center">
                            <Typography variant="h4" component="h1" sx={{ color: 'text.primary', textAlign: 'center' }}>
                                {title} <Box component="span" sx={gradientText}>{highlight}</Box>
                            </Typography>
                            <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
                                {subtitle}
                            </Typography>
                        </Stack>

                        {children}
                    </Stack>
                </CardContent>
            </Card>
        </Box>
    );
}

import React from 'react';
import { InputAdornment, TextField } from '@mui/material';

// A required, full-width field with the brand-coloured icon the sign-in
// pages put at the start of theirs.
export default function IconTextField({ icon: Icon, ...props }) {
    return (
        <TextField
            fullWidth
            required
            {...props}
            slotProps={{
                input: {
                    startAdornment: (
                        <InputAdornment position="start">
                            <Icon sx={{ color: 'primary.main' }} />
                        </InputAdornment>
                    ),
                },
            }}
        />
    );
}

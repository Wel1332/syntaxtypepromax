import { act, fireEvent, render, screen } from '@testing-library/react';
import axios from 'axios';
import LoginPage from './LoginPage';
import RegisterPage from './RegisterPage';
import StudentDetailsForm from './StudentDetailsForm';
import TeacherDetailsForm from '../../teacher/pages/TeacherDetailsForm';
import { getUserRole } from '../../../shared/auth/JwtUtils';

const mockNavigate = jest.fn();
let mockLocation;
jest.mock('react-router-dom', () => {
    const mockReact = require('react');
    return {
        useNavigate: () => mockNavigate,
        useLocation: () => mockLocation,
        Link: mockReact.forwardRef(({ to, ...props }, ref) => mockReact.createElement('a', { href: to, ref, ...props })),
    };
});
jest.mock('axios');
jest.mock('../../../shared/auth/AuthUtils', () => ({ getAuthToken: () => 'token', setAuthToken: () => {} }));
jest.mock('../../../shared/auth/JwtUtils', () => ({ getUserId: () => 7, getUserRole: jest.fn() }));

beforeEach(() => {
    mockLocation = { state: null };
});
afterEach(() => jest.useRealTimers());

const heading = () => screen.getByRole('heading', { level: 1 });
// MUI ends a required field's label with a thin space and "*".
const field = (label) => screen.getByLabelText(new RegExp(`^${label}\\W*$`));
const fill = (fields) => fields.forEach(([label, , value]) => fireEvent.change(field(label), { target: { value } }));
const payload = (fields) => Object.fromEntries(fields.map(([, key, value]) => [key, value]));
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save Details' }));

test('the sign-in page keeps its heading, fields and sign-up link', () => {
    render(<LoginPage />);

    expect(heading()).toHaveTextContent('Welcome back');
    ['Email', 'Password'].forEach((label) => expect(field(label)).toBeInTheDocument());
    expect(screen.getByRole('link', { name: /sign up|create/i })).toHaveAttribute('href', '/register');
});

test('the sign-up page keeps its heading, fields and sign-in link', () => {
    render(<RegisterPage />);

    expect(heading()).toHaveTextContent('Join the squad');
    ['Username', 'Email', 'Password', 'Confirm Password'].forEach((label) => expect(field(label)).toBeInTheDocument());
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
});

describe('the student details form', () => {
    const fields = [
        ['First Name', 'firstName', 'Ana'],
        ['Last Name', 'lastName', 'Reyes'],
        ['University Email', 'universityEmail', 'ana@uni.edu'],
        ['Course', 'course', 'BSIT'],
        ['Year Level', 'yearLevel', '2'],
        ['Class Name', 'className', 'IT 2'],
        ['Section', 'section', 'BSIT-2A'],
    ];

    beforeEach(() => getUserRole.mockReturnValue('STUDENT'));

    test('has the sign-in pages\' card, with every field', () => {
        render(<StudentDetailsForm />);

        expect(heading()).toHaveTextContent('Complete your profile');
        expect(screen.getByRole('img', { name: 'SyntaxType' })).toBeInTheDocument();
        fields.forEach(([label]) => expect(field(label)).toBeRequired());
    });

    test('asks for every field before sending anything', () => {
        render(<StudentDetailsForm />);
        save();

        ['First Name', 'Last Name', 'University Email', 'Course', 'Year Level', 'Class Name', 'Section']
            .forEach((name) => expect(screen.getByText(`${name} is required.`)).toBeInTheDocument());
        expect(axios.post).not.toHaveBeenCalled();
    });

    test('saves the details, then goes to the dashboard', async () => {
        jest.useFakeTimers();
        axios.post.mockResolvedValue({ data: {} });
        render(<StudentDetailsForm />);
        fill(fields);
        save();

        expect(await screen.findByText('Student details saved successfully!')).toBeInTheDocument();
        expect(axios.post).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/students\?userId=7$/), payload(fields), { headers: { Authorization: 'Bearer token' } });
        act(() => jest.advanceTimersByTime(2000));
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
});

describe('the teacher details form', () => {
    const fields = [
        ['First Name', 'firstName', 'Tess'],
        ['Last Name', 'lastName', 'Diaz'],
        ['Institution/School', 'institution', 'CIT-U'],
        ['Subject Taught', 'subject', 'Programming'],
    ];

    beforeEach(() => getUserRole.mockReturnValue('TEACHER'));

    test('has the sign-in pages\' card, with every field', () => {
        render(<TeacherDetailsForm />);

        expect(heading()).toHaveTextContent('Complete your profile');
        fields.forEach(([label]) => expect(field(label)).toBeRequired());
    });

    test('asks for every field before sending anything', () => {
        render(<TeacherDetailsForm />);
        save();

        ['First Name', 'Last Name', 'Institution', 'Subject']
            .forEach((name) => expect(screen.getByText(`${name} is required.`)).toBeInTheDocument());
        expect(axios.post).not.toHaveBeenCalled();
    });

    test('saves the details, then returns to the page that sent the teacher here', async () => {
        jest.useFakeTimers();
        mockLocation = { state: { from: { pathname: '/teacher/class' } } };
        axios.post.mockResolvedValue({ data: {} });
        render(<TeacherDetailsForm />);
        fill(fields);
        save();

        expect(await screen.findByText('Teacher details saved successfully!')).toBeInTheDocument();
        expect(axios.post).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/teachers\?userId=7$/), payload(fields), { headers: { Authorization: 'Bearer token' } });
        act(() => jest.advanceTimersByTime(2000));
        expect(mockNavigate).toHaveBeenCalledWith('/teacher/class', { replace: true });
    });
});

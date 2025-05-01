import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Container, Form, Button, Card, Alert, InputGroup, Spinner } from 'react-bootstrap';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import './Login.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showRegister, setShowRegister] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [registerData, setRegisterData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    first_name: '',
    last_name: '',
    email: '',
    role: 'active',
    adminCode: '',
  });
  const [forgotPasswordFirstName, setForgotPasswordFirstName] = useState('');
  const [forgotPasswordLastName, setForgotPasswordLastName] = useState('');
  const [forgotPasswordError, setForgotPasswordError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    console.log('Resetting login form state');
    setUsername('');
    setPassword('');
    setError('');
    setShowRegister(false);
    setShowForgotPassword(false);
    setForgotPasswordFirstName('');
    setForgotPasswordLastName('');
    setForgotPasswordError('');
    setIsLoading(false);
    setShowPassword(false);
    axios.interceptors.response.clear();
    return () => {
      axios.interceptors.response.clear();
    };
  }, []);

  const validateEmailFormat = (email) => {
    const re = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
    return re.test(email);
  };

  const validatePasswordMatch = (password, confirmPassword) => {
    return password === confirmPassword;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      console.log('Attempting login with:', { username, password });
      const response = await axios.post('http://127.0.0.1:8000/api/token/', {
        username,
        password,
      }, {
        headers: { 'Content-Type': 'application/json' },
        withCredentials: false,
      });
      console.log('Login response:', response.data);
      localStorage.setItem('token', response.data.access);
      localStorage.setItem('refresh_token', response.data.refresh);
      localStorage.setItem('username', username);
      console.log('Tokens stored, navigating to /tasks');
      navigate('/tasks', { replace: true });
    } catch (err) {
      console.error('Login error:', err.response?.data || err.message);
      let errorMessage = 'Login failed. Please check your credentials or network connection.';
      if (err.response) {
        if (err.response.status === 401) {
          errorMessage = 'Invalid username or password.';
        } else if (err.response.data?.detail) {
          errorMessage = err.response.data.detail;
        }
      } else if (err.request) {
        errorMessage = 'No response from server. Please check if the backend is running.';
      }
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateEmailFormat(registerData.email)) {
      setError('Please provide a valid Gmail address (e.g., user@gmail.com).');
      return;
    }

    if (!validatePasswordMatch(registerData.password, registerData.confirmPassword)) {
      setError('Passwords do not match.');
      return;
    }

    try {
      console.log('Attempting registration with data:', registerData);
      const response = await axios.post(`${API_URL}/api/register/`, {
        username: registerData.username,
        password: registerData.password,
        email: registerData.email,
        first_name: registerData.first_name,
        last_name: registerData.last_name,
        role: registerData.role,
        adminCode: registerData.adminCode,
      });
      console.log('Registration response:', response.data);
      setShowRegister(false);
      setRegisterData({
        username: '',
        password: '',
        confirmPassword: '',
        first_name: '',
        last_name: '',
        email: '',
        role: 'active',
        adminCode: '',
      });
      alert('Registration successful! Please log in.');
    } catch (err) {
      console.error('Registration error:', err.response?.data || err.message);
      const errorMessage = err.response?.data?.error || 'Registration failed. Please try again.';
      setError(errorMessage);
      if (errorMessage.includes('Invalid admin secret code') && registerData.role === 'admin') {
        setRegisterData((prev) => ({ ...prev, adminCode: '' }));
      }
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotPasswordError('');
    setIsLoading(true);

    if (!forgotPasswordFirstName.trim() || !forgotPasswordLastName.trim()) {
      setForgotPasswordError('Please enter both first name and last name.');
      setIsLoading(false);
      return;
    }

    try {
      console.log('Sending forgot password request:', {
        first_name: forgotPasswordFirstName,
        last_name: forgotPasswordLastName,
      });
      const response = await axios.post(`${API_URL}/api/password-reset/`, {
        first_name: forgotPasswordFirstName,
        last_name: forgotPasswordLastName,
      });
      console.log('Forgot password response:', response.data);
      const { token } = response.data;
      setForgotPasswordFirstName('');
      setForgotPasswordLastName('');
      setShowForgotPassword(false);
      navigate(`/change-password?token=${token}`);
    } catch (err) {
      console.error('Forgot password error:', err.response?.data || err.message);
      setForgotPasswordError(
        err.response?.data?.error || 'Failed to verify user. Please check your details.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Container className="login-container mt-5">
      {error && (
        <Alert variant="danger" onClose={() => setError('')} dismissible>
          {error}
        </Alert>
      )}
      {!showRegister && !showForgotPassword && (
        <Card className="login-card">
          <Card.Body>
            <Card.Title className="text-center mb-4">Welcome Back</Card.Title>
            <Form onSubmit={handleLogin}>
              <Form.Group className="mb-3">
                <Form.Label>Username</Form.Label>
                <Form.Control
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="Enter your username"
                  disabled={isLoading}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Password</Form.Label>
                <InputGroup>
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Enter your password"
                    disabled={isLoading}
                  />
                  <Button
                    variant="outline-secondary"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={isLoading}
                  >
                    {showPassword ? <FaEyeSlash /> : <FaEye />}
                  </Button>
                </InputGroup>
              </Form.Group>
              <Button
                variant="primary"
                type="submit"
                className="w-100 mb-3"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Logging in...
                  </>
                ) : (
                  'Login'
                )}
              </Button>
              <div className="text-center">
                <Button
                  variant="link"
                  onClick={() => setShowForgotPassword(true)}
                  className="me-2"
                  disabled={isLoading}
                >
                  Forgot Password?
                </Button>
                <Button
                  variant="link"
                  onClick={() => setShowRegister(true)}
                  disabled={isLoading}
                >
                  Register
                </Button>
              </div>
            </Form>
          </Card.Body>
        </Card>
      )}

      {showRegister && (
        <Card className="login-card">
          <Card.Body>
            <Card.Title className="text-center mb-4">Register</Card.Title>
            <Form onSubmit={handleRegister}>
              <Form.Group className="mb-3">
                <Form.Label>Username</Form.Label>
                <Form.Control
                  type="text"
                  value={registerData.username}
                  onChange={(e) =>
                    setRegisterData({ ...registerData, username: e.target.value })
                  }
                  required
                  placeholder="Choose a username"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Password</Form.Label>
                <Form.Control
                  type="password"
                  value={registerData.password}
                  onChange={(e) =>
                    setRegisterData({ ...registerData, password: e.target.value })
                  }
                  required
                  placeholder="Choose a password"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Confirm Password</Form.Label>
                <Form.Control
                  type="password"
                  value={registerData.confirmPassword}
                  onChange={(e) =>
                    setRegisterData({ ...registerData, confirmPassword: e.target.value })
                  }
                  required
                  placeholder="Confirm your password"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>First Name</Form.Label>
                <Form.Control
                  type="text"
                  value={registerData.first_name}
                  onChange={(e) =>
                    setRegisterData({ ...registerData, first_name: e.target.value })
                  }
                  required
                  placeholder="Enter your first name"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Last Name</Form.Label>
                <Form.Control
                  type="text"
                  value={registerData.last_name}
                  onChange={(e) =>
                    setRegisterData({ ...registerData, last_name: e.target.value })
                  }
                  required
                  placeholder="Enter your last name"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Email</Form.Label>
                <Form.Control
                  type="email"
                  value={registerData.email}
                  onChange={(e) =>
                    setRegisterData({ ...registerData, email: e.target.value })
                  }
                  required
                  placeholder="Enter your Gmail address (e.g., user@gmail.com)"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Role</Form.Label>
                <Form.Select
                  value={registerData.role}
                  onChange={(e) =>
                    setRegisterData({ ...registerData, role: e.target.value })
                  }
                >
                  <option value="active">Active User (Dashboard Access)</option>
                  <option value="staff">Staff (Limited Admin Access)</option>
                  <option value="admin">Admin (Full Access)</option>
                </Form.Select>
              </Form.Group>
              {registerData.role === 'admin' && (
                <Form.Group className="mb-3">
                  <Form.Label>Admin Secret Code</Form.Label>
                  <Form.Control
                    type="text"
                    value={registerData.adminCode}
                    onChange={(e) =>
                      setRegisterData({ ...registerData, adminCode: e.target.value })
                    }
                    required
                    placeholder="Enter admin secret code"
                  />
                </Form.Group>
              )}
              <Button variant="primary" type="submit" className="w-100 mb-3">
                Register
              </Button>
              <Button
                variant="link"
                onClick={() => setShowRegister(false)}
                className="w-100"
              >
                Back to Login
              </Button>
            </Form>
          </Card.Body>
        </Card>
      )}

      {showForgotPassword && (
        <Card className="login-card">
          <Card.Body>
            <Card.Title className="text-center mb-4">Forgot Password</Card.Title>
            {forgotPasswordError && (
              <Alert variant="danger" onClose={() => setForgotPasswordError('')} dismissible>
                {forgotPasswordError}
              </Alert>
            )}
            <Form onSubmit={handleForgotPassword}>
              <Form.Group className="mb-3">
                <Form.Label>First Name</Form.Label>
                <Form.Control
                  type="text"
                  value={forgotPasswordFirstName}
                  onChange={(e) => setForgotPasswordFirstName(e.target.value)}
                  required
                  placeholder="Enter your first name"
                  disabled={isLoading}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Last Name</Form.Label>
                <Form.Control
                  type="text"
                  value={forgotPasswordLastName}
                  onChange={(e) => setForgotPasswordLastName(e.target.value)}
                  required
                  placeholder="Enter your last name"
                  disabled={isLoading}
                />
              </Form.Group>
              <Button
                variant="primary"
                type="submit"
                className="w-100 mb-3"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Verifying...
                  </>
                ) : (
                  'Verify and Reset Password'
                )}
              </Button>
              <Button
                variant="link"
                onClick={() => setShowForgotPassword(false)}
                className="w-100"
                disabled={isLoading}
              >
                Back to Login
              </Button>
            </Form>
          </Card.Body>
        </Card>
      )}
    </Container>
  );
};

export default Login;
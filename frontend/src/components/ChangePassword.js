import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Container, Card, Form, Button, Alert, Spinner, ProgressBar } from 'react-bootstrap';
import './Login.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000';

const ChangePassword = () => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [strengthLabel, setStrengthLabel] = useState('');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const resetToken = searchParams.get('token');
    if (!resetToken) {
      setError('Invalid or missing reset token.');
      setTimeout(() => navigate('/login'), 3000);
    }
  }, [navigate, searchParams]);

  const evaluatePasswordStrength = (password) => {
    let strength = 0;
    if (password.length >= 8) strength += 25;
    if (/[A-Z]/.test(password)) strength += 25;
    if (/[0-9]/.test(password)) strength += 25;
    if (/[^A-Za-z0-9]/.test(password)) strength += 25;

    if (strength <= 25) setStrengthLabel('Weak');
    else if (strength <= 50) setStrengthLabel('Fair');
    else if (strength <= 75) setStrengthLabel('Good');
    else setStrengthLabel('Strong');

    setPasswordStrength(strength);
  };

  const handlePasswordChange = (e) => {
    const password = e.target.value;
    setNewPassword(password);
    evaluatePasswordStrength(password);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (!/[A-Z]/.test(newPassword)) {
      setError('Password must include at least one uppercase letter.');
      return;
    }

    if (!/[0-9]/.test(newPassword)) {
      setError('Password must include at least one number.');
      return;
    }

    if (!/[^A-Za-z0-9]/.test(newPassword)) {
      setError('Password must include at least one special character.');
      return;
    }

    setIsLoading(true);
    try {
      const resetToken = searchParams.get('token');
      await axios.post(
        `${API_URL}/api/change-password/`,
        { new_password: newPassword, token: resetToken },
        { headers: { 'Content-Type': 'application/json' } }
      );

      setSuccess('Password changed successfully.');
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to change password. Please try again.');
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
      {success && <Alert variant="success">{success}</Alert>}
      <Card className="login-card">
        <Card.Body>
          <Card.Title className="text-center mb-4">Reset Password</Card.Title>
          <Form onSubmit={handleChangePassword}>
            <Form.Group className="mb-3">
              <Form.Label>New Password</Form.Label>
              <Form.Control
                type="password"
                value={newPassword}
                onChange={handlePasswordChange}
                required
                placeholder="Enter your new password"
                disabled={isLoading}
              />
              <ProgressBar
                now={passwordStrength}
                label={strengthLabel}
                variant={
                  passwordStrength <= 25 ? 'danger' :
                  passwordStrength <= 50 ? 'warning' :
                  passwordStrength <= 75 ? 'info' : 'success'
                }
                className="mt-2"
              />
              <Form.Text className="text-muted">
                Password must be 8+ characters, with uppercase, number, and special character.
              </Form.Text>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Confirm New Password</Form.Label>
              <Form.Control
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="Confirm your new password"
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
                  Resetting Password...
                </>
              ) : (
                'Reset Password'
              )}
            </Button>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default ChangePassword;
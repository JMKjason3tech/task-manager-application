import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import axios from 'axios';
import TaskList from './components/TaskList';
import Login from './components/Login';
import ChangePassword from './components/ChangePassword';
import './App.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000';

const App = () => {
  const [forcePasswordChange, setForcePasswordChange] = useState(false);
  const [loading, setLoading] = useState(true);
  const isAuthenticated = !!localStorage.getItem('token');

  useEffect(() => {
    const checkPasswordChangeRequirement = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(`${API_URL}/api/user-profile/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setForcePasswordChange(response.data.force_password_change || false);
      } catch (err) {
        console.error('Error checking user profile:', err);
      } finally {
        setLoading(false);
      }
    };

    checkPasswordChangeRequirement();
  }, []);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route
          path="/tasks"
          element={
            isAuthenticated
              ? forcePasswordChange
                ? <Navigate to="/change-password" />
                : <TaskList />
              : <Navigate to="/login" />
          }
        />
        <Route
          path="/change-password"
          element={
            isAuthenticated
              ? <ChangePassword />
              : <Navigate to="/login" />
          }
        />
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Navigate to="/login" />} />
      </Routes>
    </Router>
  );
};

export default App;
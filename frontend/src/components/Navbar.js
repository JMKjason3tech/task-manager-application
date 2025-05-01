import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Navbar, Nav, Container, Button } from 'react-bootstrap';
import './Navbar.css';

const CustomNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const token = localStorage.getItem('token');

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refresh_token'); // Clear refresh token
    localStorage.removeItem('username');
    navigate('/login', { replace: true });
  };

  const scrollToSection = (sectionId) => {
    if (location.pathname !== '/tasks') {
      navigate('/tasks');
    }
    setTimeout(() => {
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        console.warn(`Element with ID ${sectionId} not found.`);
      }
    }, 100);
  };

  return (
    <Navbar bg="dark" variant="dark" expand="lg" sticky="top">
      <Container>
        <Navbar.Brand as={Link} to="/tasks">Task Manager</Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" />
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="me-auto">
            <Nav.Link as={Link} to="/tasks">Home</Nav.Link>
            {token && (
              <>
                <Nav.Link onClick={() => scrollToSection('create-task')}>
                  Create Task
                </Nav.Link>
                <Nav.Link onClick={() => scrollToSection('manage-tasks')}>
                  Manage Tasks
                </Nav.Link>
                <Nav.Link onClick={() => scrollToSection('manage-teams')}>
                  Teams
                </Nav.Link>
                <Nav.Link onClick={() => scrollToSection('notifications')}>
                  Notifications
                </Nav.Link>
              </>
            )}
          </Nav>
          <Nav>
            {token ? (
              <Button variant="outline-light" onClick={handleLogout}>
                Logout
              </Button>
            ) : (
              <Nav.Link as={Link} to="/login">Login</Nav.Link>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default CustomNavbar;
// src/components/TaskList.js
import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import { Container, Row, Col, Card, Button, Form, ListGroup, Badge, Modal, Spinner } from 'react-bootstrap';
import { FaEdit, FaTrash, FaPlus } from 'react-icons/fa';
import './TaskList.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000';

const TaskList = () => {
  const [tasks, setTasks] = useState([]);
  const [teams, setTeams] = useState([]);
  const [users, setUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [errors, setErrors] = useState([]);
  const [successMessage, setSuccessMessage] = useState('');
  const [loadingStates, setLoadingStates] = useState({});
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    due_date: '',
    priority: 'MEDIUM',
    status: 'TODO',
    team: null,
  });
  const [newTeam, setNewTeam] = useState({ name: '', members: [] });
  const [editTask, setEditTask] = useState(null);
  const [editTeam, setEditTeam] = useState(null);
  const [newComment, setNewComment] = useState({});
  const [editComment, setEditComment] = useState(null);
  const [newNotification, setNewNotification] = useState({ message: '', recipient: '', team: '' });
  const navigate = useNavigate();
  const editTaskRef = useRef(null);
  const titleInputRef = useRef(null);
  const location = useLocation();

  const setLoading = (key, value) => {
    setLoadingStates((prev) => ({ ...prev, [key]: value }));
  };

  const addError = (message) => {
    const id = Date.now();
    setErrors((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setErrors((prev) => prev.filter((err) => err.id !== id));
    }, 5000);
  };

  const addSuccess = (message) => {
    setSuccessMessage(message);
    setTimeout(() => setSuccessMessage(''), 5000);
  };

  useEffect(() => {
    if (location.state?.scrollTo) {
      const sectionId = location.state.scrollTo;
      const attemptScroll = () => {
        const element = document.getElementById(sectionId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        } else {
          console.warn(`Section with ID ${sectionId} not found, retrying...`);
          setTimeout(attemptScroll, 500); // Retry after 500ms if section not found
        }
      };
      attemptScroll();
    }
  }, [location.state, tasks, notifications, teams]); // Include all data dependencies

  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          try {
            const refreshToken = localStorage.getItem('refresh_token');
            if (!refreshToken) {
              addError('No refresh token found');
              navigate('/login');
              return Promise.reject(error);
            }
            const response = await axios.post(`${API_URL}/api/token/refresh/`, {
              refresh: refreshToken,
            });
            const newAccessToken = response.data.access;
            localStorage.setItem('token', newAccessToken);
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return axios(originalRequest);
          } catch (refreshError) {
            addError('Token refresh failed');
            localStorage.removeItem('token');
            localStorage.removeItem('refresh_token');
            navigate('/login');
            return Promise.reject(refreshError);
          }
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, [navigate]);

  const fetchCurrentUser = useCallback(async () => {
    setLoading('currentUser', true);
    try {
      const token = localStorage.getItem('token');
      const username = localStorage.getItem('username');
      if (!token || !username) {
        addError('Missing token or username');
        navigate('/login');
        return;
      }
      console.log('Fetching current user with token:', token);
      const response = await axios.get(`${API_URL}/api/users/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log('Current user response:', response.data);
      const user = response.data.find((u) => u.username === username);
      if (!user) {
        addError('Current user not found');
        navigate('/login');
        return;
      }
      setCurrentUser(user);
    } catch (err) {
      console.error('Fetch current user error:', err.response?.data || err.message);
      addError(`Fetch current user failed: ${err.response?.data?.detail || err.message}`);
      navigate('/login');
    } finally {
      setLoading('currentUser', false);
    }
  }, [navigate]);

  const fetchUsers = useCallback(async () => {
    setLoading('users', true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        addError('No token found');
        navigate('/login');
        return;
      }
      console.log('Fetching users with token:', token);
      const response = await axios.get(`${API_URL}/api/users/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log('Users response:', response.data);
      setUsers(response.data);
    } catch (err) {
      console.error('Fetch users error:', err.response?.data || err.message);
      addError(`Fetch users failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading('users', false);
    }
  }, [navigate]);

  const fetchTeams = useCallback(async () => {
    setLoading('teams', true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        addError('No token found');
        navigate('/login');
        return;
      }
      console.log('Fetching teams with token:', token);
      const response = await axios.get(`${API_URL}/api/teams/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log('Teams response:', response.data);
      setTeams(response.data);
    } catch (err) {
      console.error('Fetch teams error:', err.response?.data || err.message);
      addError(`Fetch teams failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading('teams', false);
    }
  }, [navigate]);

  const fetchTasks = useCallback(async () => {
    setLoading('tasks', true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        addError('No token found');
        navigate('/login');
        return;
      }
      let url = `${API_URL}/api/tasks/`;
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (statusFilter || priorityFilter) {
        url += '?' + new URLSearchParams(params).toString();
      }
      console.log('Fetching tasks from URL:', url, 'with token:', token);
      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log('Tasks response:', response.data);
      setTasks(response.data);
    } catch (err) {
      console.error('Fetch tasks error:', err.response?.data || err.message);
      addError(`Fetch tasks failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading('tasks', false);
    }
  }, [statusFilter, priorityFilter, navigate]);

  const fetchNotifications = useCallback(async () => {
    setLoading('notifications', true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        addError('No token found');
        navigate('/login');
        return;
      }
      console.log('Fetching notifications with token:', token);
      const response = await axios.get(`${API_URL}/api/notifications/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log('Notifications response:', response.data);
      setNotifications(response.data);
    } catch (err) {
      console.error('Fetch notifications error:', err.response?.data || err.message);
      addError(`Fetch notifications failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading('notifications', false);
    }
  }, [navigate]);

  useEffect(() => {
    let isMounted = true;

    const fetchAllData = async () => {
      setLoading('initial', true);
      await fetchCurrentUser();
      if (isMounted) {
        await Promise.all([fetchUsers(), fetchTeams(), fetchTasks(), fetchNotifications()]);
      }
      setLoading('initial', false);
    };

    fetchAllData();

    return () => {
      isMounted = false;
    };
  }, [fetchCurrentUser, fetchUsers, fetchTeams, fetchTasks, fetchNotifications]);

  const handleCreateTeam = useCallback(
    async (e) => {
      e.preventDefault();
      if (!newTeam.name.trim()) {
        addError('Team name is required');
        return;
      }
      setLoading('createTeam', true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const payload = {
          name: newTeam.name.trim(),
          member_ids: newTeam.members.map(member => parseInt(member)),
        };
        console.log('Creating team with payload:', payload); // Debug log
        const response = await axios.post(`${API_URL}/api/teams/`, payload, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        console.log('Team created:', response.data); // Debug log
        setNewTeam({ name: '', members: [] });
        addSuccess('Team created successfully');
        await fetchTeams();
      } catch (err) {
        const errorMessage = err.response?.data
          ? JSON.stringify(err.response.data)
          : err.message;
        addError(`Failed to create team: ${errorMessage}`);
      } finally {
        setLoading('createTeam', false);
      }
    },
    [newTeam, navigate, fetchTeams]
  );

  const handleUpdateTeam = useCallback(
    async (e) => {
      e.preventDefault();
      if (!editTeam?.name.trim()) {
        addError('Team name is required');
        return;
      }
      setLoading('updateTeam', true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const team = teams.find((t) => t.id === editTeam.id);
        if (currentUser?.id !== (team.owner?.id || team.owner)) {
          addError('You must be the team owner to update this team');
          return;
        }
        const memberIds = editTeam.members.map(id => parseInt(id));
        console.log('Member IDs to update:', memberIds);
        // Validate member IDs exist in users list
        const invalidIds = memberIds.filter(id => !users.some(user => user.id === id));
        if (invalidIds.length > 0) {
          addError(`Invalid member IDs: ${invalidIds.join(', ')}`);
          return;
        }
        const payload = {
          name: editTeam.name.trim(),
          member_ids: memberIds,
        };
        console.log('Sending update team payload:', payload);
        await axios.put(`${API_URL}/api/teams/${editTeam.id}/`, payload, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        setEditTeam(null);
        addSuccess('Team updated successfully');
        await fetchTeams();
      } catch (err) {
        console.error('Update team error:', err.response?.data || err.message);
        addError(`Failed to update team: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading('updateTeam', false);
      }
    },
    [editTeam, currentUser, teams, users, navigate, fetchTeams]
  );

  const handleDeleteTeam = useCallback(
    async (teamId) => {
      const confirmed = window.confirm('Are you sure you want to delete this team?');
      if (!confirmed) return;
      setLoading(`deleteTeam-${teamId}`, true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const team = teams.find((t) => t.id === teamId);
        if (!team) {
          addError(`Team with ID ${teamId} does not exist`);
          return;
        }
        if (currentUser?.id !== (team.owner?.id || team.owner)) {
          addError('You must be the team owner to delete this team');
          return;
        }
        await axios.delete(`${API_URL}/api/teams/${teamId}/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        addSuccess('Team deleted successfully');
        await fetchTeams();
      } catch (err) {
        addError(`Failed to delete team: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading(`deleteTeam-${teamId}`, false);
      }
    },
    [teams, currentUser, navigate, fetchTeams]
  );

  const handleCreateTask = useCallback(
    async (e) => {
      e.preventDefault();
      if (!newTask.title.trim()) {
        addError('Task title is required');
        return;
      }
      setLoading('createTask', true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const formattedDueDate = newTask.due_date ? new Date(newTask.due_date).toISOString() : null;
        const taskData = {
          ...newTask,
          title: newTask.title.trim(),
          due_date: formattedDueDate,
          team: newTask.team ? parseInt(newTask.team) : null,
        };
        await axios.post(`${API_URL}/api/tasks/`, taskData, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        setNewTask({
          title: '',
          description: '',
          due_date: '',
          priority: 'MEDIUM',
          status: 'TODO',
          team: null,
        });
        addSuccess('Task created successfully');
        await fetchTasks();
      } catch (err) {
        addError(`Failed to create task: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading('createTask', false);
      }
    },
    [newTask, navigate, fetchTasks]
  );

  const handleUpdateTask = useCallback(
    async (e) => {
      e.preventDefault();
      if (!editTask?.title.trim()) {
        addError('Task title is required');
        return;
      }
      if (!editTask?.id) {
        addError('Invalid task ID');
        return;
      }
      setLoading('updateTask', true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const formattedDueDate = editTask.due_date ? new Date(editTask.due_date).toISOString() : null;
        const taskData = {
          ...editTask,
          title: editTask.title.trim(),
          due_date: formattedDueDate,
          team: editTask.team ? parseInt(editTask.team) : null,
        };
        await axios.put(`${API_URL}/api/tasks/${editTask.id}/`, taskData, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        setEditTask(null);
        addSuccess('Task updated successfully');
        await fetchTasks();
      } catch (err) {
        addError(`Failed to update task: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading('updateTask', false);
      }
    },
    [editTask, navigate, fetchTasks]
  );

  const handleDeleteTask = useCallback(
    async (taskId) => {
      const confirmed = window.confirm('Are you sure you want to delete this task?');
      if (!confirmed) return;
      setLoading(`deleteTask-${taskId}`, true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const task = tasks.find((t) => t.id === taskId);
        if (!task) {
          addError(`Task with ID ${taskId} does not exist`);
          return;
        }
        await axios.delete(`${API_URL}/api/tasks/${taskId}/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        addSuccess('Task deleted successfully');
        await fetchTasks();
      } catch (err) {
        addError(`Failed to delete task: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading(`deleteTask-${taskId}`, false);
      }
    },
    [tasks, navigate, fetchTasks]
  );

  const handleAddComment = useCallback(
    async (taskId) => {
      const commentContent = newComment[taskId]?.trim();
      if (!commentContent) {
        addError('Comment content is required');
        return;
      }
      setLoading(`addComment-${taskId}`, true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const task = tasks.find((t) => t.id === taskId);
        if (!task) {
          addError(`Task with ID ${taskId} does not exist`);
          return;
        }
        const payload = { content: commentContent };
        await axios.post(`${API_URL}/api/tasks/${taskId}/comments/`, payload, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        setNewComment((prev) => ({ ...prev, [taskId]: '' }));
        addSuccess('Comment added successfully');
        await fetchTasks();
      } catch (err) {
        addError(`Failed to add comment: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading(`addComment-${taskId}`, false);
      }
    },
    [newComment, tasks, navigate, fetchTasks]
  );

  const handleUpdateComment = useCallback(
    async (commentId) => {
      if (!editComment?.content?.trim()) {
        addError('Comment content is required');
        return;
      }
      setLoading(`updateComment-${commentId}`, true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const payload = { content: editComment.content.trim() };
        await axios.put(`${API_URL}/api/comments/${commentId}/`, payload, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        setEditComment(null);
        addSuccess('Comment updated successfully');
        await fetchTasks();
      } catch (err) {
        addError(`Failed to update comment: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading(`updateComment-${commentId}`, false);
      }
    },
    [editComment, navigate, fetchTasks]
  );

  const handleDeleteComment = useCallback(
    async (commentId) => {
      const confirmed = window.confirm('Are you sure you want to delete this comment?');
      if (!confirmed) return;
      setLoading(`deleteComment-${commentId}`, true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        await axios.delete(`${API_URL}/api/comments/${commentId}/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        addSuccess('Comment deleted successfully');
        await fetchTasks();
      } catch (err) {
        addError(`Failed to delete comment: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading(`deleteComment-${commentId}`, false);
      }
    },
    [navigate, fetchTasks]
  );

  const handleSendNotification = useCallback(
    async (e) => {
      e.preventDefault();
      if (!newNotification.message.trim()) {
        addError('Notification message is required');
        return;
      }
      setLoading('sendNotification', true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        const payload = {
          message: newNotification.message.trim(),
          recipient: newNotification.recipient || null,
          team: newNotification.team || null,
        };
        const response = await axios.post(`${API_URL}/api/notifications/`, payload, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        const { recipients } = response.data;
        let successMessage = 'Notification sent successfully';
        if (recipients && recipients.length > 0) {
          successMessage = `Notification sent to: ${recipients.join(', ')}`;
        }
        addSuccess(successMessage);
        setNewNotification({ message: '', recipient: '', team: '' });
        await fetchNotifications();
      } catch (err) {
        addError(`Failed to send notification: ${err.response?.data?.detail || err.message}`);
      } finally {
        setLoading('sendNotification', false);
      }
    },
    [newNotification, navigate, fetchNotifications] // Added newNotification to the dependency array
  );

  const handleMarkNotificationRead = useCallback(
    async (notificationId) => {
      setLoading(`markNotification-${notificationId}`, true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          addError('No token found');
          navigate('/login');
          return;
        }
        // Fetch the latest notification data to ensure we have the current is_read value
        const response = await axios.get(
          `${API_URL}/api/notifications/${notificationId}/`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }
        );
        const notification = response.data;
        if (!notification) {
          addError('Notification not found');
          return;
        }
        const newIsRead = !notification.is_read;
        await axios.put(
          `${API_URL}/api/notifications/${notificationId}/`,
          { is_read: newIsRead },
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }
        );
        addSuccess(`Notification marked as ${newIsRead ? 'read' : 'unread'}`);
        await fetchNotifications();
      } catch (err) {
        const errorMessage = err.response?.data
          ? JSON.stringify(err.response.data)
          : err.message;
        addError(`Failed to mark notification as read: ${errorMessage}`);
      } finally {
        setLoading(`markNotification-${notificationId}`, false);
      }
    },
    [navigate, fetchNotifications] // Remove notifications dependency
  );

  const startEditing = (task) => {
    const formattedDueDate = task.due_date ? new Date(task.due_date).toISOString().slice(0, 16) : '';
    setEditTask({ ...task, due_date: formattedDueDate, team: task.team?.id || null });
    setTimeout(() => {
      if (editTaskRef.current) {
        editTaskRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (titleInputRef.current) {
        titleInputRef.current.focus();
      }
    }, 100);
  };

  const startEditingTeam = (team) => {
    setEditTeam({
      id: team.id,
      name: team.name,
      members: team.members.map((member) => member.id.toString()),
      owner: team.owner,
    });
  };

  const startEditingComment = (comment) => {
    setEditComment({ id: comment.id, content: comment.content });
  };

  if (!currentUser && !loadingStates.initial && !errors.length) {
    return <div>Loading user data...</div>;
  }

  return (
    <div>
      <Navbar />
      <Container className="task-list-container mt-5">
        <h2 className="mb-4">Tasks</h2>
        {errors.map((err) => (
          <p key={err.id} className="text-danger font-weight-bold">
            {err.message}
          </p>
        ))}
        {successMessage && (
          <p className="text-success font-weight-bold">{successMessage}</p>
        )}
        {Object.values(loadingStates).some(Boolean) && (
          <div className="text-primary d-flex align-items-center">
            <Spinner animation="border" size="sm" className="me-2" />
            Loading...
          </div>
        )}

        <h3 className="mt-5">Create New Team</h3>
        <Form onSubmit={handleCreateTeam} className="mb-4">
          <Form.Group className="mb-3">
            <Form.Label>Team Name</Form.Label>
            <Form.Control
              type="text"
              value={newTeam.name}
              onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })}
              required
              disabled={loadingStates.createTeam}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Members</Form.Label>
            <Form.Control
              as="select"
              multiple
              value={newTeam.members}
              onChange={(e) => {
                const selected = Array.from(e.target.selectedOptions, (option) => option.value);
                setNewTeam({ ...newTeam, members: selected });
              }}
              disabled={loadingStates.createTeam}
            >
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.username}
                </option>
              ))}
            </Form.Control>
          </Form.Group>
          <Button type="submit" disabled={loadingStates.createTeam || !newTeam.name.trim()}>
            {loadingStates.createTeam ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Creating...
              </>
            ) : (
              <>
                <FaPlus className="me-2" />
                Create Team
              </>
            )}
          </Button>
        </Form>

        <h3 className="mt-5" id="manage-teams">Manage Teams</h3>
        {teams.length === 0 && !loadingStates.teams && <p>No teams available.</p>}
        <Row>
          {teams.map((team) => (
            <Col md={4} key={team.id} className="mb-4">
              <div>
                <Card>
                  <Card.Body>
                    <Card.Title>{team.name}</Card.Title>
                    <Card.Text>Owner: {team.owner?.username || 'Unknown'}</Card.Text>
                    <Card.Text>
                      Members:{' '}
                      {team.members && team.members.length > 0
                        ? team.members.map((member) => member?.username || 'Unknown').join(', ')
                        : 'No members'}
                    </Card.Text>
                    {currentUser && (team.owner?.id || team.owner) === currentUser.id && (
                      <div>
                        <Button
                          variant="outline-primary"
                          onClick={() => startEditingTeam(team)}
                          disabled={loadingStates[`updateTeam-${team.id}`] || loadingStates[`deleteTeam-${team.id}`]}
                          className="me-2"
                        >
                          <FaEdit /> Edit
                        </Button>
                        <Button
                          variant="outline-danger"
                          onClick={() => handleDeleteTeam(team.id)}
                          disabled={loadingStates[`deleteTeam-${team.id}`]}
                        >
                          {loadingStates[`deleteTeam-${team.id}`] ? (
                            <Spinner animation="border" size="sm" />
                          ) : (
                            <>
                              <FaTrash /> Delete
                            </>
                          )}
                        </Button>
                      </div>
                    )}
                  </Card.Body>
                </Card>
              </div>
            </Col>
          ))}
        </Row>

        <Modal show={!!editTeam} onHide={() => setEditTeam(null)} centered>
          <Modal.Header closeButton>
            <Modal.Title>Editing Team: {editTeam?.name}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form onSubmit={handleUpdateTeam}>
              <Form.Group className="mb-3">
                <Form.Label>Team Name</Form.Label>
                <Form.Control
                  type="text"
                  value={editTeam?.name || ''}
                  onChange={(e) => setEditTeam({ ...editTeam, name: e.target.value })}
                  required
                  disabled={loadingStates.updateTeam}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Members</Form.Label>
                <Form.Control
                  as="select"
                  multiple
                  value={editTeam?.members || []}
                  onChange={(e) => {
                    const selected = Array.from(e.target.selectedOptions, (option) => option.value);
                    setEditTeam({ ...editTeam, members: selected });
                  }}
                  disabled={loadingStates.updateTeam}
                >
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.username}
                    </option>
                  ))}
                </Form.Control>
              </Form.Group>
              <Button type="submit" disabled={loadingStates.updateTeam || !editTeam?.name.trim()}>
                {loadingStates.updateTeam ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Updating...
                  </>
                ) : (
                  'Update Team'
                )}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setEditTeam(null)}
                disabled={loadingStates.updateTeam}
                className="ms-2"
              >
                Cancel
              </Button>
            </Form>
          </Modal.Body>
        </Modal>

        <h3 id="create-task" className="mt-5">Create New Task</h3>
        <Form onSubmit={handleCreateTask} className="mb-4">
          <Form.Group className="mb-3">
            <Form.Label>Title</Form.Label>
            <Form.Control
              type="text"
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              required
              disabled={loadingStates.createTask}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Description</Form.Label>
            <Form.Control
              as="textarea"
              value={newTask.description}
              onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              disabled={loadingStates.createTask}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Due Date</Form.Label>
            <Form.Control
              type="datetime-local"
              value={newTask.due_date}
              onChange={(e) => setNewTask({ ...newTask, due_date: e.target.value })}
              disabled={loadingStates.createTask}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Priority</Form.Label>
            <Form.Select
              value={newTask.priority}
              onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
              disabled={loadingStates.createTask}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Status</Form.Label>
            <Form.Select
              value={newTask.status}
              onChange={(e) => setNewTask({ ...newTask, status: e.target.value })}
              disabled={loadingStates.createTask}
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DONE">Done</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Team</Form.Label>
            <Form.Select
              value={newTask.team || ''}
              onChange={(e) => setNewTask({ ...newTask, team: e.target.value || null })}
              disabled={loadingStates.createTask}
            >
              <option value="">No Team</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
          <Button type="submit" disabled={loadingStates.createTask || !newTask.title.trim()}>
            {loadingStates.createTask ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Creating...
              </>
            ) : (
              <>
                <FaPlus className="me-2" />
                Create Task
              </>
            )}
          </Button>
        </Form>

        <h3 className="mt-5">Filter Tasks</h3>
        <Row className="mb-4">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Filter by Status</Form.Label>
              <Form.Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                disabled={loadingStates.tasks}
              >
                <option value="">All</option>
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="DONE">Done</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Filter by Priority</Form.Label>
              <Form.Select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                disabled={loadingStates.tasks}
              >
                <option value="">All</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </Form.Select>
            </Form.Group>
          </Col>
        </Row>

        <h3 id="manage-tasks" className="mt-5">Task List</h3>
        {tasks.length === 0 && !loadingStates.tasks && <p>No tasks available.</p>}
        <Row>
          {tasks.map((task) => (
            <Col md={4} key={task.id} className="mb-4">
              <div>
                <Card>
                  <Card.Body>
                    <Card.Title>{task.title}</Card.Title>
                    <Card.Text>{task.description}</Card.Text>
                    <Card.Text>
                      Due: {task.due_date ? new Date(task.due_date).toLocaleDateString() : 'No due date'}
                    </Card.Text>
                    <Card.Text>Priority: {task.priority}</Card.Text>
                    <Card.Text>
                      Status: <span className={`status-${task.status.toLowerCase()}`}>{task.status}</span>
                    </Card.Text>
                    <Card.Text>
                      Team: <span className="team-name">
                        {task.team ? teams.find((t) => t.id === task.team)?.name : 'No Team'}
                      </span>
                    </Card.Text>
                    <Card.Text>Created By: {task.created_by?.username || 'Unknown'}</Card.Text>
                    <Button
                      variant="outline-primary"
                      onClick={() => startEditing(task)}
                      disabled={loadingStates[`updateTask-${task.id}`] || loadingStates[`deleteTask-${task.id}`]}
                      className="me-2"
                    >
                      <FaEdit /> Edit
                    </Button>
                    <Button
                      variant="outline-danger"
                      onClick={() => handleDeleteTask(task.id)}
                      disabled={loadingStates[`deleteTask-${task.id}`]}
                    >
                      {loadingStates[`deleteTask-${task.id}`] ? (
                        <Spinner animation="border" size="sm" />
                      ) : (
                        <>
                          <FaTrash /> Delete
                        </>
                      )}
                    </Button>

                    <div className="comments-section mt-3">
                      <h5>Comments</h5>
                      {task.comments && task.comments.length > 0 ? (
                        <ListGroup>
                          {task.comments.map((comment) => (
                            <ListGroup.Item key={comment.id}>
                              {editComment && editComment.id === comment.id ? (
                                <div>
                                  <Form.Control
                                    as="textarea"
                                    value={editComment.content}
                                    onChange={(e) =>
                                      setEditComment({ ...editComment, content: e.target.value })
                                    }
                                    disabled={loadingStates[`updateComment-${comment.id}`]}
                                    className="mb-2"
                                  />
                                  <Button
                                    variant="primary"
                                    onClick={() => handleUpdateComment(comment.id)}
                                    disabled={loadingStates[`updateComment-${comment.id}`]}
                                    className="me-2"
                                  >
                                    {loadingStates[`updateComment-${comment.id}`] ? (
                                      <Spinner animation="border" size="sm" />
                                    ) : (
                                      'Save'
                                    )}
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    onClick={() => setEditComment(null)}
                                    disabled={loadingStates[`updateComment-${comment.id}`]}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <div>
                                  <strong>{comment.user?.username || 'Unknown'}</strong>: {comment.content}{' '}
                                  {currentUser?.id === (comment.user?.id || comment.user) && (
                                    <>
                                      <Button
                                        variant="link"
                                        onClick={() => startEditingComment(comment)}
                                        disabled={
                                          loadingStates[`updateComment-${comment.id}`] ||
                                          loadingStates[`deleteComment-${comment.id}`]
                                        }
                                      >
                                        <FaEdit />
                                      </Button>
                                      <Button
                                        variant="link"
                                        onClick={() => handleDeleteComment(comment.id)}
                                        disabled={loadingStates[`deleteComment-${comment.id}`]}
                                      >
                                        {loadingStates[`deleteComment-${comment.id}`] ? (
                                          <Spinner animation="border" size="sm" />
                                        ) : (
                                          <FaTrash />
                                        )}
                                      </Button>
                                    </>
                                  )}
                                </div>
                              )}
                            </ListGroup.Item>
                          ))}
                        </ListGroup>
                      ) : (
                        <p>No comments yet.</p>
                      )}
                      <Form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAddComment(task.id);
                        }}
                        className="mt-3"
                      >
                        <Form.Group>
                          <Form.Control
                            as="textarea"
                            placeholder="Add a comment..."
                            value={newComment[task.id] || ''}
                            onChange={(e) =>
                              setNewComment((prev) => ({ ...prev, [task.id]: e.target.value }))
                            }
                            disabled={loadingStates[`addComment-${task.id}`]}
                          />
                        </Form.Group>
                        <Button
                          type="submit"
                          className="mt-2"
                          disabled={loadingStates[`addComment-${task.id}`] || !newComment[task.id]?.trim()}
                        >
                          {loadingStates[`addComment-${task.id}`] ? (
                            <Spinner animation="border" size="sm" />
                          ) : (
                            'Add Comment'
                          )}
                        </Button>
                      </Form>
                    </div>
                  </Card.Body>
                </Card>
              </div>
            </Col>
          ))}
        </Row>

        <Modal show={!!editTask} onHide={() => setEditTask(null)} centered>
          <Modal.Header closeButton>
            <Modal.Title>Editing Task: {editTask?.title}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form onSubmit={handleUpdateTask}>
              <Form.Group className="mb-3">
                <Form.Label>Title</Form.Label>
                <Form.Control
                  type="text"
                  value={editTask?.title || ''}
                  onChange={(e) => setEditTask({ ...editTask, title: e.target.value })}
                  required
                  ref={titleInputRef}
                  disabled={loadingStates.updateTask}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Description</Form.Label>
                <Form.Control
                  as="textarea"
                  value={editTask?.description || ''}
                  onChange={(e) => setEditTask({ ...editTask, description: e.target.value })}
                  disabled={loadingStates.updateTask}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Due Date</Form.Label>
                <Form.Control
                  type="datetime-local"
                  value={editTask?.due_date || ''}
                  onChange={(e) => setEditTask({ ...editTask, due_date: e.target.value })}
                  disabled={loadingStates.updateTask}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Priority</Form.Label>
                <Form.Select
                  value={editTask?.priority || 'MEDIUM'}
                  onChange={(e) => setEditTask({ ...editTask, priority: e.target.value })}
                  disabled={loadingStates.updateTask}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </Form.Select>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Status</Form.Label>
                <Form.Select
                  value={editTask?.status || 'TODO'}
                  onChange={(e) => setEditTask({ ...editTask, status: e.target.value })}
                  disabled={loadingStates.updateTask}
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="DONE">Done</option>
                </Form.Select>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Team</Form.Label>
                <Form.Select
                  value={editTask?.team || ''}
                  onChange={(e) => setEditTask({ ...editTask, team: e.target.value || null })}
                  disabled={loadingStates.updateTask}
                >
                  <option value="">No Team</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Button type="submit" disabled={loadingStates.updateTask || !editTask?.title.trim()}>
                {loadingStates.updateTask ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Updating...
                  </>
                ) : (
                  'Update Task'
                )}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setEditTask(null)}
                disabled={loadingStates.updateTask}
                className="ms-2"
              >
                Cancel
              </Button>
            </Form>
          </Modal.Body>
        </Modal>

        <h3 className="mt-5">Send Notification</h3>
        <Form onSubmit={handleSendNotification} className="mb-4">
          <Form.Group className="mb-3">
            <Form.Label>Message</Form.Label>
            <Form.Control
              as="textarea"
              value={newNotification.message}
              onChange={(e) => setNewNotification({ ...newNotification, message: e.target.value })}
              required
              disabled={loadingStates.sendNotification}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Recipient</Form.Label>
            <Form.Control
              as="select"
              value={newNotification.recipient}
              onChange={(e) => setNewNotification({ ...newNotification, recipient: e.target.value, team: '' })}
              disabled={loadingStates.sendNotification}
            >
              <option value="">None</option>
              <option value="all">All Users</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.username}
                </option>
              ))}
            </Form.Control>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Team (Optional)</Form.Label>
            <Form.Control
              as="select"
              value={newNotification.team}
              onChange={(e) => setNewNotification({ ...newNotification, team: e.target.value, recipient: '' })}
              disabled={loadingStates.sendNotification || newNotification.recipient}
            >
              <option value="">None</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </Form.Control>
          </Form.Group>
          <Button type="submit" disabled={loadingStates.sendNotification || !newNotification.message.trim()}>
            {loadingStates.sendNotification ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Sending...
              </>
            ) : (
              'Send Notification'
            )}
          </Button>
        </Form>

      <h3 className="mt-5" id="notifications">Notifications</h3>
        {notifications.length === 0 && !loadingStates.notifications && <p>No notifications available.</p>}
        <ListGroup>
          {notifications.map((notif) => (
            <ListGroup.Item key={notif.id}>
              {notif.message} - From: {notif.sender?.username || 'Unknown'}{' '}
              {(currentUser?.id === (notif.user?.id || notif.user) || currentUser?.is_superuser) && (
                <Form.Check
                  type="checkbox"
                  label="Mark as Read"
                  checked={notif.is_read}
                  onChange={() => handleMarkNotificationRead(notif.id)}
                  disabled={loadingStates[`markNotification-${notif.id}`]}
                  className="d-inline-block me-2"
                />
              )}
              <Badge bg={notif.is_read ? 'success' : 'warning'}>
                {notif.is_read ? 'Read' : 'Unread'}
              </Badge>
              {notif.read_by && notif.sender?.id === currentUser?.id && (
                <small className="d-block mt-1 text-muted">
                  Read by: {notif.read_by.join(', ')}
                </small>
              )}
            </ListGroup.Item>
          ))}
        </ListGroup>
      </Container>
    </div>
  );
};

export default TaskList;
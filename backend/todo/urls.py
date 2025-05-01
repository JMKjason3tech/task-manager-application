from django.urls import path, re_path
from django.views.generic import TemplateView
from .views import (
    TaskListCreateView, TaskRetrieveUpdateDestroyView,
    TeamListCreateView, TeamRetrieveUpdateDestroyView,
    CommentListCreateView, CommentRetrieveUpdateDestroyView,
    NotificationListCreateView, NotificationRetrieveUpdateView,
    RegisterView, PasswordResetRequestView,
    UserListView, ChangePasswordView, UserProfileView,
    UserProfileUpdateView, DeleteAccountView,
)

urlpatterns = [
    path('tasks/', TaskListCreateView.as_view(), name='task-list-create'),
    path('tasks/<int:pk>/', TaskRetrieveUpdateDestroyView.as_view(), name='task-detail'),
    path('teams/', TeamListCreateView.as_view(), name='team-list-create'),
    path('teams/<int:pk>/', TeamRetrieveUpdateDestroyView.as_view(), name='team-detail'),
    path('tasks/<int:task_id>/comments/', CommentListCreateView.as_view(), name='comment-list-create'),
    path('comments/<int:pk>/', CommentRetrieveUpdateDestroyView.as_view(), name='comment-detail'),
    path('notifications/', NotificationListCreateView.as_view(), name='notification-list-create'),
    path('notifications/<int:pk>/', NotificationRetrieveUpdateView.as_view(), name='notification-detail'),
    path('register/', RegisterView.as_view(), name='register'),
    path('password-reset/', PasswordResetRequestView.as_view(), name='password_reset_request'),
    path('users/', UserListView.as_view(), name='user-list'),
    path('change-password/', ChangePasswordView.as_view(), name='change_password'),
    path('user-profile/', UserProfileView.as_view(), name='user_profile'),
    path('update-profile/', UserProfileUpdateView.as_view(), name='update_profile'),
    path('delete-account/', DeleteAccountView.as_view(), name='delete_account'),
    re_path(r'^.*', TemplateView.as_view(template_name='index.html'), name='home'),
]
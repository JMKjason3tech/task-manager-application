from django.contrib import admin
from .models import Task, Team, Comment, Notification, UserProfile,PasswordResetToken

@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ('title', 'created_by', 'team', 'due_date', 'priority', 'status', 'created_at')
    list_filter = ('priority', 'status', 'team')
    search_fields = ('title', 'description')

@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'created_at')
    filter_horizontal = ('members',)

@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ('task', 'user', 'content', 'created_at')
    list_filter = ('task', 'user')

@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('user', 'message', 'read', 'created_at')  # Ensure 'is_read' is changed to 'read'
    list_filter = ('read',)  # Ensure 'is_read' is changed to 'read'

@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'force_password_change')
    list_filter = ('force_password_change',)

@admin.register(PasswordResetToken)
class PasswordResetTokenAdmin(admin.ModelAdmin):
    list_display = ('user', 'token', 'created_at')
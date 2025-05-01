from rest_framework import permissions
from .models import Team

class IsTeamMemberOrOwner(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        # For Team objects
        if isinstance(obj, Team):
            return obj.owner == request.user or obj.members.filter(id=request.user.id).exists()
        # For Task or Comment objects
        if hasattr(obj, 'team'):
            if obj.team is None:
                return obj.created_by == request.user  # Personal tasks
            return obj.team.owner == request.user or obj.team.members.filter(id=request.user.id).exists() or obj.created_by == request.user
        return obj.created_by == request.user

class IsOwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return obj.user == request.user
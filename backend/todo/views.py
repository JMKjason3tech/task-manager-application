import uuid
from rest_framework import generics, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.contrib.auth.models import User
from django.conf import settings
from django.utils import timezone
from .models import Task, Team, Comment, Notification, UserProfile, PasswordResetToken
from .serializers import TaskSerializer, TeamSerializer, CommentSerializer, NotificationSerializer, UserSerializer, UserProfileSerializer
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .permissions import IsTeamMemberOrOwner, IsOwnerOrReadOnly
from django.shortcuts import get_object_or_404

class IsAuthenticatedOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.method in permissions.SAFE_METHODS or (request.user and request.user.is_authenticated)

class IsTeamOwner(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        return obj.owner == request.user

class TaskListCreateView(generics.ListCreateAPIView):
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticatedOrReadOnly, IsTeamMemberOrOwner]
    filterset_fields = ['status', 'priority', 'due_date']

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Task.objects.none()
        if user.is_superuser:
            return Task.objects.all()
        return Task.objects.filter(created_by=user) | Task.objects.filter(team__members=user)

    def perform_create(self, serializer):
        task = serializer.save(created_by=self.request.user)
        if task.team:
            for member in task.team.members.exclude(id=self.request.user.id):
                Notification.objects.create(
                    user=member,
                    message=f"You were assigned to task '{task.title}' in team '{task.team.name}'"
                )

class TaskRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticatedOrReadOnly, IsTeamMemberOrOwner]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Task.objects.none()
        if user.is_superuser:
            return Task.objects.all()
        return Task.objects.filter(created_by=user) | Task.objects.filter(team__members=user)

    def perform_update(self, serializer):
        try:
            task = serializer.save()
            print(f"Task {task.id} updated by {self.request.user.username}")
        except Exception as e:
            print(f"Error updating task: {e}")
            raise

    def perform_destroy(self, instance):
        try:
            print(f"Deleting task {instance.id} by {self.request.user.username}")
            instance.delete()
        except Exception as e:
            print(f"Error deleting task: {e}")
            raise

class TeamListCreateView(generics.ListCreateAPIView):
    serializer_class = TeamSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return (Team.objects.filter(members=user) | Team.objects.filter(owner=user)).distinct()

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def perform_create(self, serializer):
        try:
            print(f"Creating team with data: {self.request.data}")
            team = serializer.save(owner=self.request.user)
            print(f"Team {team.id} created by {self.request.user.username}")
        except Exception as e:
            print(f"Error creating team: {e}")
            raise

class TeamRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = TeamSerializer
    permission_classes = [permissions.IsAuthenticated, IsTeamOwner]

    def get_queryset(self):
        user = self.request.user
        return Team.objects.filter(owner=user)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def perform_update(self, serializer):
        try:
            team = serializer.save()
            print(f"Team {team.id} updated by {self.request.user.username}")
        except Exception as e:
            print(f"Error updating team: {e}")
            raise

    def perform_destroy(self, instance):
        try:
            print(f"Deleting team {instance.id} by {self.request.user.username}")
            instance.delete()
        except Exception as e:
            print(f"Error deleting team: {e}")
            raise

class CommentListCreateView(generics.ListCreateAPIView):
    serializer_class = CommentSerializer
    permission_classes = [IsAuthenticatedOrReadOnly, IsTeamMemberOrOwner]

    def get_queryset(self):
        task_id = self.kwargs['task_id']
        return Comment.objects.filter(task_id=task_id)

    def perform_create(self, serializer):
        try:
            task_id = self.kwargs['task_id']
            task = get_object_or_404(Task, id=task_id)
            serializer.save(user=self.request.user, task=task)
            if task.created_by != self.request.user:
                Notification.objects.create(
                    user=task.created_by,
                    message=f"{self.request.user.username} commented on your task: {task.title}"
                )
        except Exception as e:
            print(f"Error creating comment: {e}")
            raise

class CommentRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]

    def get_queryset(self):
        return Comment.objects.all()

class NotificationListCreateView(generics.ListCreateAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return Notification.objects.all()
        return Notification.objects.filter(user=user)

    def perform_create(self, serializer):
        recipient_id = self.request.data.get('recipient')
        team_id = self.request.data.get('team')
        message = self.request.data.get('message')
        recipients = []

        if not message:
            raise serializers.ValidationError({"message": "Message is required."})

        if recipient_id == 'all':
            users = User.objects.exclude(id=self.request.user.id)
            notifications = [
                Notification(
                    user=user,
                    message=message,
                    sender=self.request.user,
                )
                for user in users
            ]
            Notification.objects.bulk_create(notifications)
            recipients = [user.username for user in users]
        elif recipient_id:
            recipient = get_object_or_404(User, id=recipient_id)
            serializer.save(user=recipient, sender=self.request.user)
            recipients = [recipient.username]
        elif team_id:
            team = get_object_or_404(Team, id=team_id)
            for member in team.members.exclude(id=self.request.user.id):
                Notification.objects.create(
                    user=member,
                    message=message,
                    sender=self.request.user,
                    team=team
                )
                recipients.append(member.username)
        else:
            raise serializers.ValidationError({"recipient": "Recipient or team must be specified."})

        return Response({"message": "Notification sent successfully", "recipients": recipients}, status=status.HTTP_201_CREATED)

class NotificationRetrieveUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return Notification.objects.all()
        return Notification.objects.filter(user=user)

    def get_serializer(self, *args, **kwargs):
        kwargs['partial'] = True
        return super().get_serializer(*args, **kwargs)

    def perform_update(self, serializer):
        try:
            print(f"Updating notification with data: {self.request.data}")
            notification = self.get_object()
            was_read = notification.read
            serializer.save()
            if not was_read and serializer.validated_data.get('read', False):
                print(f"Notification marked as read by {self.request.user.username}")
                if notification.sender and notification.sender != self.request.user:
                    print(f"Creating notification for sender {notification.sender.username}")
                    Notification.objects.create(
                        user=notification.sender,
                        message=f"Notification '{notification.message}' was read by {self.request.user.username}",
                        sender=self.request.user
                    )
        except Exception as e:
            print(f"Error updating notification: {e}")
            raise

class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        first_name = request.data.get('first_name')
        last_name = request.data.get('last_name')

        if not first_name or not last_name:
            return Response(
                {'error': 'First name and last name are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.get(first_name=first_name, last_name=last_name)
        except User.DoesNotExist:
            return Response(
                {'error': 'User not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        token = str(uuid.uuid4())
        PasswordResetToken.objects.create(user=user, token=token)
        return Response(
            {'message': 'User verified', 'token': token},
            status=status.HTTP_200_OK
        )

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = UserSerializer

    def post(self, request, *args, **kwargs):
        username = request.data.get('username')
        password = request.data.get('password')
        email = request.data.get('email')
        first_name = request.data.get('first_name')
        last_name = request.data.get('last_name')
        admin_code = request.data.get('adminCode')
        role = request.data.get('role')

        if not username or not password or not email or not first_name or not last_name:
            return Response({'error': 'Please provide username, email, password, first name, and last name'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(username=username).exists():
            return Response({'error': 'Username already exists'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email=email).exists():
            return Response({'error': 'Email already exists'}, status=status.HTTP_400_BAD_REQUEST)

        if role == 'admin':
            if admin_code != settings.ADMIN_CODE:
                return Response(
                    {'error': 'Invalid admin secret code. Please try again or register as a staff/active user.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        is_admin = admin_code == settings.ADMIN_CODE and role == 'admin'
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name
        )
        if role == 'staff' or is_admin:
            user.is_staff = True
        if is_admin:
            user.is_superuser = True
        user.save()

        if role == 'staff':
            admins = User.objects.filter(is_superuser=True).exclude(id=user.id)
            for admin in admins:
                Notification.objects.create(
                    user=admin,
                    message=f"New staff user registered: {username}",
                    sender=user
                )

        return Response({'message': 'User created successfully', 'is_admin': is_admin}, status=status.HTTP_201_CREATED)

class ChangePasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = request.data.get('token')
        new_password = request.data.get('new_password')

        if not token or not new_password:
            return Response(
                {'error': 'Token and new password are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            reset_token = PasswordResetToken.objects.get(token=token)
            if not reset_token.is_valid():
                reset_token.delete()
                return Response(
                    {'error': 'Token is expired or invalid'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            user = reset_token.user
            user.set_password(new_password)
            user.save()

            try:
                profile = user.profile
            except UserProfile.DoesNotExist:
                profile = UserProfile.objects.create(user=user)
            profile.force_password_change = False
            profile.save()

            reset_token.delete()
            return Response(
                {'message': 'Password changed successfully'},
                status=status.HTTP_200_OK
            )
        except PasswordResetToken.DoesNotExist:
            return Response(
                {'error': 'Invalid token'},
                status=status.HTTP_400_BAD_REQUEST
            )

class UserProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            profile = request.user.profile
        except UserProfile.DoesNotExist:
            profile = UserProfile.objects.create(user=request.user)
        serializer = UserProfileSerializer(profile)
        return Response(serializer.data, status=status.HTTP_200_OK)

class UserProfileUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def put(self, request):
        user = request.user
        try:
            profile = user.profile
        except UserProfile.DoesNotExist:
            profile = UserProfile.objects.create(user=user)

        data = request.data
        user.first_name = data.get('first_name', user.first_name)
        user.last_name = data.get('last_name', user.last_name)
        user.email = data.get('email', user.email)
        user.save()

        if 'avatar' in request.FILES:
            profile.avatar = request.FILES['avatar']
            profile.save()

        serializer = UserProfileSerializer(profile)
        return Response({'message': 'Profile updated successfully', 'profile': serializer.data}, status=status.HTTP_200_OK)

class DeleteAccountView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request):
        user = request.user
        user.delete()
        return Response({'message': 'Account deleted successfully'}, status=status.HTTP_204_NO_CONTENT)

class UserListView(generics.ListAPIView):
    queryset = User.objects.all().distinct()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
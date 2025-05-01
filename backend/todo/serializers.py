from rest_framework import serializers
from .models import Task, Team, Comment, Notification
from django.contrib.auth.models import User
from .models import UserProfile

class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ['force_password_change', 'avatar']

class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'email', 'profile']

class TaskSerializer(serializers.ModelSerializer):
    team = serializers.PrimaryKeyRelatedField(queryset=Team.objects.all(), required=False, allow_null=True)
    created_by = UserSerializer(read_only=True)
    comments = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = ['id', 'title', 'description', 'due_date', 'priority', 'status', 'team', 'created_by', 'created_at', 'updated_at', 'comments']
    
    def get_comments(self, obj):
        comments = Comment.objects.filter(task=obj)
        return CommentSerializer(comments, many=True).data

class CommentSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    task = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'task', 'user', 'content', 'created_at']

    def validate_content(self, value):
        if not value.strip():
            raise serializers.ValidationError("Comment content cannot be empty.")
        if len(value.strip()) > 1000:
            raise serializers.ValidationError("Comment content cannot exceed 1000 characters.")
        return value.strip()

class TeamSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    members = UserSerializer(many=True, read_only=True)
    tasks = TaskSerializer(many=True, read_only=True)
    member_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )

    class Meta:
        model = Team
        fields = ['id', 'name', 'owner', 'members', 'created_at', 'tasks', 'member_ids']

def validate_name(self, value):
    if not value.strip():
        raise serializers.ValidationError("Team name cannot be empty.")
    request = self.context.get('request')
    if request and request.user:
        # If updating, exclude the current instance from the duplicate check
        if self.instance is not None:
            if value.strip() == self.instance.name:  # If the name hasn't changed, allow it
                return value.strip()
            if Team.objects.filter(name=value.strip(), owner=request.user).exclude(id=self.instance.id).exists():
                raise serializers.ValidationError("A team with this name already exists for this owner.")
        # If creating a new team
        else:
            if Team.objects.filter(name=value.strip(), owner=request.user).exists():
                raise serializers.ValidationError("A team with this name already exists for this owner.")
    return value.strip()

    def validate_member_ids(self, value):
        if not value:
            return []
        users = User.objects.filter(id__in=value)
        if len(users) != len(value):
            invalid_ids = set(value) - set(users.values_list('id', flat=True))
            raise serializers.ValidationError(f"Invalid user IDs: {invalid_ids}")
        return value

    def create(self, validated_data):
        try:
            member_ids = validated_data.pop('member_ids', [])
            # Remove the explicit owner argument; it's already passed via serializer.save
            team = Team.objects.create(**validated_data)
            if member_ids:
                team.members.set(member_ids)
            # Add the owner to the members (owner is already set via validated_data)
            team.members.add(team.owner)
            return team
        except Exception as e:
            raise serializers.ValidationError(f"Failed to create team: {str(e)}")

    def update(self, instance, validated_data):
        try:
            member_ids = validated_data.pop('member_ids', None)
            instance.name = validated_data.get('name', instance.name)
            instance.save()
            if member_ids is not None:
                instance.members.clear()
                instance.members.set(member_ids)
                instance.members.add(instance.owner)
                for member in instance.members.exclude(id=instance.owner.id):
                    Notification.objects.create(
                        user=member,
                        message=f"Team '{instance.name}' members updated by {instance.owner.username}"
                    )
            return instance
        except Exception as e:
            raise serializers.ValidationError(f"Failed to update team: {str(e)}")

class NotificationSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    sender = UserSerializer(read_only=True)
    team = serializers.PrimaryKeyRelatedField(queryset=Team.objects.all(), required=False, allow_null=True)

    class Meta:
        model = Notification
        fields = ['id', 'user', 'sender', 'team', 'message', 'read', 'created_at']
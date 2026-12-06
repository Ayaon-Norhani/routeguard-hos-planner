from rest_framework import serializers
from .models import Trip

class TripRequestSerializer(serializers.Serializer):
    current_location = serializers.CharField(max_length=200, trim_whitespace=True)
    pickup_location = serializers.CharField(max_length=200, trim_whitespace=True)
    dropoff_location = serializers.CharField(max_length=200, trim_whitespace=True)
    current_cycle_used = serializers.FloatField(min_value=0.0, max_value=70.0)
    rest_strategy = serializers.ChoiceField(
        choices=["STANDARD_10", "SPLIT_7_3"], default="STANDARD_10", required=False
    )

class TripRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = Trip
        fields = [
            "id",
            "current_location",
            "pickup_location",
            "dropoff_location",
            "current_cycle_used",
            "rest_strategy",
            "plan_data",
            "created_at",
        ]
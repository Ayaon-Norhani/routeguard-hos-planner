from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import Trip
from .serializers import TripRequestSerializer, TripRecordSerializer
from .services.routing import geocode_location, get_route_leg
from .services.hos_engine import simulate_hos_trip

@api_view(["GET"])
def health_check(request):
    return Response({"status": "ok", "service": "RouteGuard ELD API"}, status=status.HTTP_200_OK)

@api_view(["GET", "POST"])
def trips_collection(request):
    if request.method == "GET":
        recent = Trip.objects.all()[:10]
        return Response(TripRecordSerializer(recent, many=True).data, status=status.HTTP_200_OK)

    serializer = TripRequestSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    data = serializer.validated_data
    try:
        curr_geo = geocode_location(data["current_location"])
        pick_geo = geocode_location(data["pickup_location"])
        drop_geo = geocode_location(data["dropoff_location"])

        leg1 = get_route_leg(curr_geo, pick_geo)
        leg2 = get_route_leg(pick_geo, drop_geo)

        plan = simulate_hos_trip(
            curr_geo,
            pick_geo,
            drop_geo,
            leg1,
            leg2,
            data["current_cycle_used"],
            rest_strategy=data.get("rest_strategy", "STANDARD_10"),
        )

        trip_obj = Trip.objects.create(
            current_location=curr_geo["label"],
            pickup_location=pick_geo["label"],
            dropoff_location=drop_geo["label"],
            current_cycle_used=data["current_cycle_used"],
            rest_strategy=data.get("rest_strategy", "STANDARD_10"),
            plan_data=plan,
        )
        return Response(TripRecordSerializer(trip_obj).data, status=status.HTTP_201_CREATED)
    except ValueError as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({"error": f"Routing failed: {str(e)}"}, status=status.HTTP_502_BAD_GATEWAY)

@api_view(["GET"])
def trip_detail(request, pk):
    trip_obj = get_object_or_404(Trip, pk=pk)
    return Response(TripRecordSerializer(trip_obj).data, status=status.HTTP_200_OK)
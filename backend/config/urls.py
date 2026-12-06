from django.contrib import admin
from django.urls import path
from api.views import health_check, trips_collection, trip_detail

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/trips/", trips_collection, name="trips-collection"),
    path("api/trips/<int:pk>/", trip_detail, name="trip-detail"),
]
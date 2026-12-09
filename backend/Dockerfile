# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

# Restore first so code-only changes reuse the package layer.
COPY Directory.Build.props Directory.Packages.props ./
COPY src/VehicleMaintenanceTracker.Domain/VehicleMaintenanceTracker.Domain.csproj src/VehicleMaintenanceTracker.Domain/
COPY src/VehicleMaintenanceTracker.Application/VehicleMaintenanceTracker.Application.csproj src/VehicleMaintenanceTracker.Application/
COPY src/VehicleMaintenanceTracker.Infrastructure/VehicleMaintenanceTracker.Infrastructure.csproj src/VehicleMaintenanceTracker.Infrastructure/
COPY src/VehicleMaintenanceTracker.Api/VehicleMaintenanceTracker.Api.csproj src/VehicleMaintenanceTracker.Api/
RUN dotnet restore src/VehicleMaintenanceTracker.Api/VehicleMaintenanceTracker.Api.csproj

COPY src/ src/
RUN dotnet publish src/VehicleMaintenanceTracker.Api/VehicleMaintenanceTracker.Api.csproj \
    --configuration Release \
    --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS runtime

# The aspnet image has no curl; compose uses it for the readiness health check.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Named volumes inherit this directory's ownership on first mount.
RUN mkdir -p /keys && chown "$APP_UID:$APP_UID" /keys

WORKDIR /app
COPY --from=build /app/publish ./

USER $APP_UID
EXPOSE 8080
ENV ASPNETCORE_HTTP_PORTS=8080
ENTRYPOINT ["dotnet", "VehicleMaintenanceTracker.Api.dll"]

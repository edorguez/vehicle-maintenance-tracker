using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace VehicleMaintenanceTracker.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261210153618_AddIntervalOverrides : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "interval_overrides",
            columns: table => new
            {
                vehicle_id = table.Column<Guid>(type: "uuid", nullable: false),
                component_key = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                interval_miles = table.Column<int>(type: "integer", nullable: true),
                interval_months = table.Column<int>(type: "integer", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_interval_overrides", x => new { x.vehicle_id, x.component_key });
                table.ForeignKey(
                    name: "fk_interval_overrides_vehicles_vehicle_id",
                    column: x => x.vehicle_id,
                    principalTable: "vehicles",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "interval_overrides");
    }
}

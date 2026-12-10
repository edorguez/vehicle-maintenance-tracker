using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace VehicleMaintenanceTracker.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261210021943_AddServiceRecords : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "service_records",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                vehicle_id = table.Column<Guid>(type: "uuid", nullable: false),
                performed_on = table.Column<DateOnly>(type: "date", nullable: false),
                mileage = table.Column<int>(type: "integer", nullable: false),
                title = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                category = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                cost = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                shop = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                notes = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_service_records", x => x.id);
                table.ForeignKey(
                    name: "fk_service_records_vehicles_vehicle_id",
                    column: x => x.vehicle_id,
                    principalTable: "vehicles",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "service_record_components",
            columns: table => new
            {
                service_record_id = table.Column<Guid>(type: "uuid", nullable: false),
                component_key = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_service_record_components", x => new { x.service_record_id, x.component_key });
                table.ForeignKey(
                    name: "fk_service_record_components_service_records_service_record_id",
                    column: x => x.service_record_id,
                    principalTable: "service_records",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "ix_service_record_components_component_key",
            table: "service_record_components",
            column: "component_key");

        migrationBuilder.CreateIndex(
            name: "ix_service_records_vehicle_id_performed_on_mileage_created_at_",
            table: "service_records",
            columns: new[] { "vehicle_id", "performed_on", "mileage", "created_at", "id" },
            descending: new[] { false, true, true, true, true });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "service_record_components");

        migrationBuilder.DropTable(
            name: "service_records");
    }
}

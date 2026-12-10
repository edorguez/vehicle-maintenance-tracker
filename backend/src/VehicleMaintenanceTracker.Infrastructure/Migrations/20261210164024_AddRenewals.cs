using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace VehicleMaintenanceTracker.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261210164024_AddRenewals : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "renewals",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                vehicle_id = table.Column<Guid>(type: "uuid", nullable: false),
                type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                provider = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                expires_on = table.Column<DateOnly>(type: "date", nullable: false),
                cost = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: true),
                notes = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_renewals", x => x.id);
                table.ForeignKey(
                    name: "fk_renewals_vehicles_vehicle_id",
                    column: x => x.vehicle_id,
                    principalTable: "vehicles",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "ix_renewals_vehicle_id_expires_on",
            table: "renewals",
            columns: new[] { "vehicle_id", "expires_on" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "renewals");
    }
}

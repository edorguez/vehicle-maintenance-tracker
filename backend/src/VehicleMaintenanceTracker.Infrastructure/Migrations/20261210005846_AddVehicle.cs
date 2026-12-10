using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace VehicleMaintenanceTracker.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261210005846_AddVehicle : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "vehicles",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                owner_id = table.Column<Guid>(type: "uuid", nullable: false),
                make = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                model = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                year = table.Column<int>(type: "integer", nullable: false),
                nickname = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                plate = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                vin = table.Column<string>(type: "character varying(17)", maxLength: 17, nullable: true),
                current_mileage = table.Column<int>(type: "integer", nullable: false),
                notes = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_vehicles", x => x.id);
                table.ForeignKey(
                    name: "fk_vehicles_users_owner_id",
                    column: x => x.owner_id,
                    principalTable: "AspNetUsers",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "ix_vehicles_owner_id",
            table: "vehicles",
            column: "owner_id",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "vehicles");
    }
}

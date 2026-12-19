CREATE TABLE "Departments" ("Id" serial PRIMARY KEY,"Name" text);
CREATE TABLE "Shifts" ("Id" serial PRIMARY KEY,"Name" text,"StartTime" time,"EndTime" time,"GraceMinutes" int);
CREATE TABLE "Employees" ("Id" serial PRIMARY KEY,"DepartmentId" int,"ShiftId" int,"Role" int,"FullName" text,"Position" text,"Email" text unique,"PasswordHash" text,"CreatedAtUtc" timestamptz,"IsActive" boolean);
CREATE TABLE "AttendanceRecords" ("Id" serial PRIMARY KEY,"EmployeeId" int,"WorkDate" date,"CheckInUtc" timestamptz,"CheckOutUtc" timestamptz,"UpdatedAtUtc" timestamptz,"Status" int);
CREATE TABLE "LeaveRequests" ("Id" serial PRIMARY KEY,"EmployeeId" int,"StartDate" date,"EndDate" date,"Type" int,"Reason" text,"Status" int,"CreatedAtUtc" timestamptz,"ReviewedById" int,"ReviewedAtUtc" timestamptz);
CREATE TABLE "AuditLogs" ("AdminId" int,"AttendanceRecordId" int,"Action" text,"OldValue" text,"NewValue" text,"Reason" text,"CreatedAtUtc" timestamptz);
INSERT INTO "Departments" ("Name") VALUES ('Design');
INSERT INTO "Shifts" ("Name","StartTime","EndTime","GraceMinutes") VALUES ('Day','09:00','17:00',10);

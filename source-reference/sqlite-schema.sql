CREATE TABLE Projects (
 id varchar(48) PRIMARY KEY, customer nvarchar(150) NOT NULL, panel nvarchar(100) NOT NULL,
 source nvarchar(32) NOT NULL, detail nvarchar(500) NOT NULL,
 step int NOT NULL CHECK(step BETWEEN 1 AND 12), versionNo int NOT NULL,
 job nvarchar(80), updated varchar(32) NOT NULL, released varchar(32),
 changeText nvarchar(2000), impact nvarchar(30), amount decimal(14,2)
, planData text);

CREATE UNIQUE INDEX JobNumber ON Projects(job) WHERE job IS NOT NULL;

CREATE TABLE Materials (
 project varchar(48) NOT NULL REFERENCES Projects(id), itemIndex int NOT NULL,
 item nvarchar(200) NOT NULL, qty int NOT NULL CHECK(qty>0), PRIMARY KEY(project,itemIndex)
);

CREATE TABLE Documents (
 project varchar(48) NOT NULL REFERENCES Projects(id), kind int NOT NULL CHECK(kind BETWEEN 0 AND 5),
 rev int NOT NULL, blobId varchar(40) NOT NULL UNIQUE, filename nvarchar(240) NOT NULL,
 bytes int NOT NULL, sha256 varchar(64) NOT NULL, versionNo int NOT NULL, PRIMARY KEY(project,kind,rev)
);

CREATE TABLE Events (
 project varchar(48) NOT NULL REFERENCES Projects(id), versionNo int NOT NULL,
 actor varchar(64) NOT NULL, actedAs varchar(32) NOT NULL, fromStep int NOT NULL, toStep int NOT NULL,
 decision nvarchar(100) NOT NULL, notes nvarchar(2000) NOT NULL, created varchar(32) NOT NULL,
 snapshot text NOT NULL, PRIMARY KEY(project,versionNo)
);

CREATE TABLE Deliveries (
 project varchar(48) NOT NULL REFERENCES Projects(id), team varchar(32) NOT NULL,
 kind int NOT NULL, rev int NOT NULL, PRIMARY KEY(project,team,kind),
 FOREIGN KEY(project,kind,rev) REFERENCES Documents(project,kind,rev)
);

CREATE TABLE UserRoles (
 principal varchar(64) NOT NULL, roleName varchar(32) NOT NULL, PRIMARY KEY(principal,roleName)
);

CREATE TABLE Inventory (
 serialNo int PRIMARY KEY,
 itemName nvarchar(250) NOT NULL,
 itemCode varchar(32) NOT NULL UNIQUE,
 hsnCode nvarchar(64),
 unitName nvarchar(32) NOT NULL,
 quantity decimal(18,4) NULL
);

CREATE TABLE SupplyOrders (po nvarchar(64) PRIMARY KEY,itemCode varchar(32) NOT NULL REFERENCES Inventory(itemCode),vendor nvarchar(150) NOT NULL,qty int NOT NULL,remaining int NOT NULL,eta varchar(10) NOT NULL);

CREATE TABLE Projects (
 id varchar(48) PRIMARY KEY, customer nvarchar(150) NOT NULL, panel nvarchar(100) NOT NULL,
 source nvarchar(32) NOT NULL, detail nvarchar(500) NOT NULL, costingIncharge nvarchar(150) NOT NULL DEFAULT '',
 orderClass nvarchar(32), enquiryDeadline varchar(32),
 step int NOT NULL CHECK(step BETWEEN 1 AND 12), versionNo int NOT NULL,
 job nvarchar(80), updated varchar(32) NOT NULL, released varchar(32),
 changeText nvarchar(2000), impact nvarchar(30), amount decimal(14,2)
);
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
CREATE TABLE DesignDistributions (
 project varchar(48) NOT NULL REFERENCES Projects(id), copyType varchar(16) NOT NULL
 CHECK(copyType IN ('mechanical','assembly')), rev int NOT NULL,
 processDate varchar(10) NOT NULL, personIncharge nvarchar(150) NOT NULL,
 blobId varchar(40) NOT NULL UNIQUE, filename nvarchar(240) NOT NULL,
 bytes int NOT NULL, sha256 varchar(64) NOT NULL, versionNo int NOT NULL,
 PRIMARY KEY(project,copyType,rev)
);
CREATE TABLE DirectDesignEntries (
 id varchar(48) PRIMARY KEY, customer nvarchar(150) NOT NULL, panel nvarchar(100) NOT NULL,
 created varchar(32) NOT NULL, updated varchar(32) NOT NULL
);
CREATE TABLE DirectDesignCopies (
 entryId varchar(48) NOT NULL REFERENCES DirectDesignEntries(id), copyType varchar(16) NOT NULL
 CHECK(copyType IN ('mechanical','assembly')), rev int NOT NULL,
 processDate varchar(10) NOT NULL, personIncharge nvarchar(150) NOT NULL,
 blobId varchar(40) NOT NULL UNIQUE, filename nvarchar(240) NOT NULL,
 bytes int NOT NULL, sha256 varchar(64) NOT NULL, PRIMARY KEY(entryId,copyType,rev)
);
CREATE TABLE ProductionUpdates (
 updateId varchar(40) PRIMARY KEY, project varchar(48) NOT NULL REFERENCES Projects(id),
 stageKey varchar(32) NOT NULL CHECK(stageKey IN ('laser-cutting','bending-machine','welding-work',
 'grinding','surfacing','treatment-plant','paint-shop','assembly','filter','bush','wiring',
 'full-body-assembly')),
 processDate varchar(10) NOT NULL, workerName nvarchar(150) NOT NULL,
 supervisorName nvarchar(150) NOT NULL, blobId varchar(40) NOT NULL UNIQUE,
 filename nvarchar(240) NOT NULL, bytes int NOT NULL, sha256 varchar(64) NOT NULL,
 completedQty int, delayReason nvarchar(1000) NOT NULL DEFAULT '', downtimeHours real,
 created varchar(32) NOT NULL, actor varchar(64) NOT NULL
);
CREATE TABLE CapacitySettings (
 stationKey varchar(8) PRIMARY KEY, crew int NOT NULL CHECK(crew BETWEEN 0 AND 99)
);
CREATE TABLE QualityInspections (
 inspectionId varchar(40) PRIMARY KEY, project varchar(48) NOT NULL REFERENCES Projects(id),
 stageKey varchar(32) NOT NULL CHECK(stageKey IN ('laser-cutting','bending-machine','welding-work',
 'grinding','surfacing','treatment-plant','paint-shop','assembly','filter','bush','wiring',
 'full-body-assembly')),
 reviewNo int NOT NULL CHECK(reviewNo BETWEEN 1 AND 3),
 reviewResult nvarchar(16) CHECK(reviewResult IN ('Approved','Failed')), processDate varchar(10) NOT NULL,
 inspectionTime varchar(5) NOT NULL, inspectionIncharge nvarchar(150) NOT NULL,
 blobId varchar(40) UNIQUE, filename nvarchar(240), bytes int, sha256 varchar(64),
 created varchar(32) NOT NULL, actor varchar(64) NOT NULL
);
CREATE TABLE ClientCertifications (
 certificationId varchar(40) PRIMARY KEY, project varchar(48) NOT NULL REFERENCES Projects(id),
 reviewNo int NOT NULL CHECK(reviewNo BETWEEN 1 AND 3),
 reviewResult nvarchar(16) NOT NULL CHECK(reviewResult IN ('Approved','Failed')),
 processDate varchar(10) NOT NULL, processTime varchar(5) NOT NULL,
 personIncharge nvarchar(150) NOT NULL, blobId varchar(40) UNIQUE,
 filename nvarchar(240), bytes int, sha256 varchar(64),
 created varchar(32) NOT NULL, actor varchar(64) NOT NULL,
 UNIQUE(project,reviewNo)
);
CREATE TABLE Events (
 project varchar(48) NOT NULL REFERENCES Projects(id), versionNo int NOT NULL,
 actor varchar(64) NOT NULL, actedAs varchar(32) NOT NULL, fromStep int NOT NULL, toStep int NOT NULL,
 decision nvarchar(100) NOT NULL, notes nvarchar(2000) NOT NULL, created varchar(32) NOT NULL,
 processDate varchar(10), personIncharge nvarchar(150),
 snapshot nvarchar(max) NOT NULL, PRIMARY KEY(project,versionNo)
);
CREATE TABLE Deliveries (
 project varchar(48) NOT NULL REFERENCES Projects(id), team varchar(32) NOT NULL,
 kind int NOT NULL, rev int NOT NULL, PRIMARY KEY(project,team,kind),
 FOREIGN KEY(project,kind,rev) REFERENCES Documents(project,kind,rev)
);
CREATE TABLE UserRoles (
 principal varchar(64) NOT NULL, roleName varchar(32) NOT NULL, PRIMARY KEY(principal,roleName)
);


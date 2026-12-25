CREATE TABLE Specifications (
 project varchar(48) NOT NULL REFERENCES Projects(id),
 rev int NOT NULL, blobId varchar(40) NOT NULL UNIQUE, filename nvarchar(240) NOT NULL,
 bytes int NOT NULL, sha256 varchar(64) NOT NULL, versionNo int NOT NULL,
 PRIMARY KEY(project,rev)
);

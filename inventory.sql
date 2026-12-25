CREATE TABLE Inventory (
 serialNo int PRIMARY KEY,
 itemName nvarchar(250) NOT NULL,
 itemCode varchar(32) NOT NULL UNIQUE,
 hsnCode nvarchar(64),
 unitName nvarchar(32) NOT NULL,
 quantity decimal(18,4) NULL
);

CREATE TABLE IncomingOrders (
 serialNo INTEGER PRIMARY KEY AUTOINCREMENT,
 project varchar(48) REFERENCES Projects(id),
 costingPerson nvarchar(150) NOT NULL,
 orderStatus nvarchar(32) NOT NULL,
 orderType nvarchar(32) NOT NULL,
 priority nvarchar(16) NOT NULL,
 readyForProposal int NOT NULL DEFAULT 1, processDate varchar(10)
);
CREATE UNIQUE INDEX IncomingOrderProject ON IncomingOrders(project) WHERE project IS NOT NULL;

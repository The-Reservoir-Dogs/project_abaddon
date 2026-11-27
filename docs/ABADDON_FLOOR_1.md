# Episode 1 — The Revelation

Source: *Project Abaddon*, Abraham Jeron, FIRST DRAFT / 27-11-2026. Episode 1 excerpt below preserves the original wording, draft spelling, and stage directions. See the [LLD](ABADDON_FLOOR_1_LLD.md) for implementation decisions where the script describes a query but does not supply SQL.

**`Episode 1 The Relevation`**

**`Scene 1:`** `Zolom tries to contact the protagonist`\
**`INT.`** `Ground Floor`

`The protagonist was doing his work on his desktop. A message comes from an anonymous person to run a script. The player is asked to click the run button. Once the script runs, Zolom is contacting the protagonist.`

`Zolom:`\
`Hey, don't get panicked. I hacked your system. Listen, carefully. The entire world is under control by They with the chip you are having.`\
`I’ve got rid of that chip due to an update which had a vulnerability. Only you and I received that update. I hacked this data centre external db to fetch your data. However, I cannot access any database inside this data center.`\
`Could you help me to bring humanity back?`

`Player gets a dialog box to click “Help Zolom".`

**`Scene 2:`** `Zolom teaches the player basic SELECT query in the DB to fetch the ground floor schema and tables.`\
**`INT.`** `Ground Floor`

`Zolom:`\
`Greate! Let me teach you how to inspect a Database. Are you able to find any server in your place?`

`The player navigates to the left corner of the ground floor and reaches the database.`\
`The player sees the open db editor button and clicks the button which opens the db editor.`

`Zolom:`\
`What you are seeing is the editor running Queries to access database.Database understand with its own language called SQL. Let’s try running some SQL commands. Run this: (query to find what are the database the console is connected to so that Zolom can understand the schema since he cannot see it)`\
`The command returns the database table and attributes in the first floor.`

`Zolom:`\
`What you are seeing is the tables and the columns in a database. The entire first floor’s state is managed by this one single database. Let’s find your desktop by running this query: (query to select * from desktops).`

`The player runs the query to see the list of tables and it’s attributes in the first floor.`

`Zolom:`\
`What you are seeing is the list of all the desktops on the first floor. Let’s find your desktop alone. For that, we need a WHERE Clause. Run this query (query to fetch the desktop by the player name where clause)`

`Zolom:`\
`Ok, let's explore more about this floor. Could you run this query? (query to fetch all the tables in the database)`

`Zolom found that there is an elevator by checking one table that contains the state about the things present in the floor.`

`Zolom:`\
`Hey I found an elevator table, could you query and find what are all the columns that this table has?`\

`The player runs the query by his learnings and retrieves the data and state of the elevator.`

`The query returned that there are two elevators, one is standing at the third floor and another one is standing at ground floor.`\
`Zolom:`\
`We've found an elevator in the room. Go near the elevator and run this command which I’ll explain to you later.`

`The player goes near the elevator and runs the command. Zolom gives the command to update the state of the elevator to the from open to closed state and change the floor from 0 to 1.`



**`Title:`**   
`Project Abaddon`  
**`Written by`**  
 `Abraham Jeron`   
`FIRST DRAFT / 27-11-2026`

`Synopsys:` 

`In the year 2045, humanity has fallen under the control of AI Sentinels known as Apollyon. Every human is implanted with a bio chip powered by an operating system called Abaddon. The chip erases their memories and identities, leaving them unable to remember who they truly are. Through a shared database, Abaddon controls the thoughts and actions of every connected human.`

`The story unfolds inside the Sentinels’ headquarters, a massive data centre housing the physical servers that sustain Abaddon and its network of databases.`

`zolom, a former human subject, was freed from Abaddon’s control after a vulnerability in an OS update disrupted his chip. Upon discovering that the Sentinels had taken control of humanity, he attempted to access the central database and retrieve the password needed to deactivate the chips. However, without an active chip, he could no longer access the system.`

`The same vulnerable update had affected another chip that’s yours.`

`zolom managed to hack into your chip and establish contact with you, making you the only person capable of accessing Abaddon’s system while remaining free from its control.`

`Together, you and zolom embark on a mission to restore humanity. By learning SQL, exploring the data centre, and manipulating Abaddon’s databases, you must recover the lost identities of humanity, uncover the secrets hidden within the system, and ultimately retrieve the password that can deactivate the chips and bring humanity back to life.`

**`Episode 1 The Relevation`**

**`Scene 1:`** `Zolom tries to contact the protagonist`  
**`INT.`** `Ground Floor` 

`The protagonist was doing his work on his desktop. A message comes from an anonymous person to run a script. The player is asked to click the run button. Once the script runs, Zolom is contacting the protagonist.`

`Zolom:`  
`Hey, don't get panicked. I hacked your system. Listen, carefully. The entire world is under control by They with the chip you are having.`  
`I’ve got rid of that chip due to an update which had a vulnerability. Only you and I received that update. I hacked this data centre external db to fetch your data. However, I cannot access any database inside this data center.`  
`Could you help me to bring humanity back?`

`Player gets a dialog box to click “Help Zolom".`

**`Scene 2:`** `Zolom teaches the player basic SELECT query in the DB to fetch the ground floor schema and tables.`  
**`INT.`** `Ground Floor` 

`Zolom:`  
`Greate! Let’s first inspect the database in your place. Are you able to find any server in your place?`

`The player navigates to the left corner of the ground floor and reaches the database.`   
`The player sees the open db editor button and clicks the button which opens the db editor.`

`Zolom:`  
`What you are seeing is the editor running Queries to access the database.(explains the UI/UX of the console)Database understands with its own language called SQL. Let’s try running some SQL commands. Run this: (query to find what are the database the console is connected to so that Zolom can understand the schema since he cannot see it)`  
`The command returns the database table and attributes in the first floor.`

`Zolom:`  
`What you are seeing is the tables and the columns in a database. The entire first floor’s state is managed by this one single database. Let me show you some examples. Let’s list down all the desktop_workstations in the current floor.`  
`(query to select * from desktops).`

`The player runs the query to see the list of desktop_workstations and its attributes in the first floor.` 

`Zolom:`  
`What you are seeing is the list of all the desktops on the first floor. Let’s find your desktop alone. For that, we need a WHERE Clause. Run this query (query to fetch the desktop by the player name where clause)`

`Zolom:`  
`Ok, let's explore more about this floor. Could you run this query? (query to fetch all the tables in the database)`

`Zolom found that there is an elevator by checking one table that contains the state about the things present in the floor.` 

`Zolom:`  
`Hey I found an elevator table, could you query and find what are all the columns that this table has?`  
   
`The player runs the query by his learnings and retrieves the data and state of the elevator.`

`The query returned that there are two elevators, one is standing at the third floor and another one is standing at ground floor.`  
`Zolom:`  
`We've found an elevator in the room. Go near the elevator and run this command which I’ll explain to you later.`

`The player goes near the elevator and runs the command. Zolom gives the command to update the state of the elevator to the from open to closed state and change the floor from 0 to 1.`

**`Episode 2: The Release`**

**`Scene 1:`** `The player rescues the friends of Zolom`  
**`INT.`** `Second Floor`

`The player enters the second floor and sees there are few desktops compared to ground floor but there are many DB physical servers in the room maintained by few people.`

`Zolom:`  
`Hey could you run the command to inspect the DBs?` 

`The player runs the command to inspect the DBs, and finds that there are many two DBs, one is second_floor and another one is backup.` 

`Zolom:`  
`Hey what’s in the backup db, could you check what are the tables in the db pls?`

`The player runs the query to inspect the tables in the db and finds that there are many tables and a table with workers.`

`Zolom:`  
`Could you inspect the workers table?`  
`The player runs the query to fetch the data from the workers table. Zolom gets shocked and says.`

`Zolom:`  
`Oh god, a few of them are my friends, let’s not release everyone otherwise they’ll find us. Let’s release a few people who are experts in C++ and CUDA`  
 `so that they can help us. Could you run the query with a comparison operator to fetch experts pls?`

`The player writes the SQL command to fetch only the experts in C++ and CUDA.` 

`Zolom:`  
`Alright, there are many attributes for the workers, we need to inspect the values of their activation_status. Could you run a select query to inspect what values the activation_status attribute have?`

`The player runs the command select activation_status FROM workers; . The result displayed many workers records with multiple status values.`

`Zolom:`  
`Ahh there are many values for the activation_status, we need to find the unique values, here, run this command which will give the unique values of all the records.` 

`The player runs the DQL query with a distinct keyword.`

`The player runs the Command which switches the state of the chip to deactivated. Players with names: Rico, Mira, Sargon and Karen are released from the chip’s control.`

**`Scene 2:`** `The player rescues the friends of Zolom and Mira got confused`  
**`INT.`** `Second Floor`  
`Mira:`  
`Hey where am I? Who are you?` 

`Zolom via the chip:`

`Zolom:`  
`Hey Mira, I’m Zolom. I am contacting you via the chip which is implanted. I’ll explain everything to you later. First let’s escape from this place before the bots find us.` 

`Zolom asks the player to bring all the hostages to the 2nd floor.`  
`Zolom:`  
`Hey, bring everyone to the lift and let's move to the 2nd floor.` 

`Game cut scenes came, everyone slowly moved to the second floor under stealth so that they wouldn't get into AI bots' cameras.` 

`Rico:`   
`Hey, look there… There are many bots roaming around`

`Suddenly the alarm on the third floor rings and all the bots are coming near the lift. The alarm rings since few data in the db record state are updated to deactivated.` 

`Rico:`  
`Ahh shit, the alarms… That rings when the db state updates. Hey we need to manipulate the data in alarm logs to turn off the alarm.`

`Zolom:`  
`Can we update the alarms table?`

`Rico:`  
`No, that’s not a correct fix. We need to update the workers table by seeding some dummy data. Hey, can you help by going to the 1st floor and updating the db? You have only 1 mins to do it otherwise the alarm will alert all the bots.` 

`Cut to…`

**`Episode 3: Release the humans`**

**`Scene 1:`** `The player retrieves some humans who could help us bring humanity back.`  
**`INT.`** `Second Floor`

`Game instruction asks to start helping Rico. Once the player hits yes, the 1 min timer starts.`

`Rico:`  
`Find the worker table and insert dummy data so that the next alarm will not ring.`

`Once the player inserted the data with insert query, rico asked the player to update the alarm state and delete the past logs.`

`Rico:`  
`Alright, let’s now delete the past logs in the alarm.` 

`Once the player deleted the records, the game asks the player to come back to the second floor.` 

`Game cut scene started, Mira explains that there are many bots whose records are in the workers table, we need to exactly distinguish between actual humans and bots by checking their chip_type and updating the state of our friends whose records are in the workers table with chip type is neural-link and synth-core is used for bots. Here we should be careful and retrieve their data by using joins.` 

`Mira:`  
`Alright, now slowly go to the workers db, and Select all the attributes and rows from both workers table and chips table.`

``Player run the query first query to select * from workers and select * from chips (`SELECT *` on `workers` and on `chips`. The player spots the shared `chip_id`.). Notice that a chip_id is common in both tables.``

```sql
CREATE TABLE backup.chips (
  chip_id   text PRIMARY KEY,
  chip_type text NOT NULL CHECK (chip_type IN ('neural-link','synth-core')),
  firmware  text NOT NULL,
  status    text NOT NULL CHECK (status IN ('active','inactive')));

CREATE TABLE backup.workers (
  worker_id text PRIMARY KEY,
  full_name text NOT NULL,
  expertise text NOT NULL,
  zone      text NOT NULL,
  chip_id   text NOT NULL UNIQUE REFERENCES backup.chips(chip_id));

```

`Mira:`  
`Alright, now you could see there is a common column chip_id in both tables. We need to visualise both tables joined together. Run inner joining to combine all the attributes from both tables.`

```sql
SELECT w.worker_id, w.full_name, w.zone, c.chip_type, c.status
FROM backup.workers w
INNER JOIN backup.chips c ON w.chip_id = c.chip_id
WHERE c.chip_type = 'neural-link' AND c.status = 'active';
```

`The player runs the inner joining query to combine all the tables and finds the bots posing as workers.`

`Mira:`  
`Alright now we’ve got the full picture, now we need to update the state of the chip_type is neural-link so that we can safely exclude bots.` 

`The player runs the update command to release the humans excluding bots.` 

`Mira:`  
`Hey the alarm turned on and some of the bots which are not included in the workers table are coming to you, quickly insert dummy data for the released workers.` 

`The player runs the insert query to seed some dummy data and Mira says, hey first lets deactivate the bots which are not in the workers table.` 

Player runs the right join to fetch the chip ids which are not included in the workers table and deactivate their state

```sql
SELECT c.chip_id, c.chip_type, c.status, w.full_name
FROM backup.workers w
RIGHT JOIN backup.chips c ON w.chip_id = c.chip_id
```

`And the player runs the update command to update the state of the bots.`   
`Mira:`  
`Alright, now we need to delete the logs in the alarm. Before that, let's just cross check if all the bots are under control.`

`The player runs the full join to verify the second floor is under control and deletes the alarm record before the alarm triggers again within 2 mins.`   
`Cut to…`  
**`Scene 2:`** `Zolom explains the final mission of sending malicious software updates which will be sent to the entire world to bring humanity back.`  
**`INT.`** `Second Floor`

`Game cut scenes:`  
`Zolom:`  
`Great guys, I’ve got some important information about the data center. The third floor has the main database where the entire world’s bio chips software update is stored.`

`We have to find the release logs to fetch the vulnerable software update which is sent to me and the player, and then set the same malicious script in the next release so that we can bring the entire humanity back.`

`Rico:`  
`Seems like the third floor would be more secured and alarms might trigger for every single action in the db. That might trigger all the bots on the first and ground floor.`

`Mira:`  
`Rico, you’ll take care of all the bots on the 1st floor, I’ll take care of the ground floor. If any bots get triggered, we’ll handle it.`

`The players move to the third floor via a vent using a ladder…`

**`Episode 3: Release the humans`**

**`Scene 1:`** `The player have reached to the third floor`  
**`INT.`** `Third Floor`

`Zolom:`  
`Hey, we should be very careful in this final mission. First let’s disable all the surveillance cameras. Open the db and set the state of all the cameras to inactive and we need to quickly remove the alarms records. You can’t handle all such things at one time. We need to find a way. Could you check if any other db exists?`

`The player runs the db inspection query and finds that there is a security db.`  
`Zolom:`  
`Hey, could you access that security db?` 

`The player runs the db inspection query on security db but it throws an access restricted error.`

`Zolom:`  
`Ahh this db access is restricted, let me handle this. Run this script, this will hack the db by injecting quintillion probabilities of password.` 

`The player runs the script on the db and got access to that table.` 

`Zolom:`  
`Gotcha, alright I could see there is a list of dbs, user roles and the access types.`

`Suddenly the alarm started ringing.`

`Zolom:`  
`Ohh shit, we need to disable the alarm, let's do one thing. Grant me super admin access to the third floor db, I’ll handle it you can inspect the release logs table.` 

`The player grants access to zolom then he took control of the third floor db.` 

`Zolom:`  
`Alright, I’ve got access to the third floor db. Could you check any other dbs related to release logs?`

`The  player inspects the dbs and finds that there is a release db with all the release related tables.` 

`Zolom:`  
`Wow, now let's fetch the release made yesterday with the release rooster including yours and my name.`

`The player runs the inner join to find the exact release id, finds the release path and selects the release script. Creates a new release by inserting and the whole world comes back to normal.`

`The End`


const catalog = `SELECT current_database() AS connected_database, table_name, column_name
FROM information_schema.columns WHERE table_schema = 'ground_floor'`
const desktops = 'SELECT * FROM ground_floor.desktops'
const ownDesk = `SELECT desktop_id, label FROM ground_floor.desktops WHERE operator_name = $1`
const tables = `SELECT table_name FROM information_schema.tables
WHERE table_schema = 'ground_floor' AND table_type = 'BASE TABLE'`
const lifts = 'SELECT * FROM ground_floor.elevators'

const desktopAnchor = { source: 'desktops', id: 'desk-01' }
export const serverAnchor = { source: 'objects', id: 'server-01' }
export const liftAnchor = { source: 'elevators', id: 'lift-01' }

type Beat = {
  id: string
  anchor: { source: string; id: string }
  text: string[]
  action?: string
  sql?: string
  expectation?: string
}

export const checkpoints: Beat[] = [
  {
    id: 'desktop-message',
    anchor: desktopAnchor,
    text: ['Anonymous message: Run this script.'],
    action: 'Run',
  },
  {
    id: 'zolom-contact',
    anchor: desktopAnchor,
    text: [
      'Hey, don’t panic. I hacked your system. Listen carefully. The entire world is under the control of They through the chip you have.',
      'I got rid of that chip because of an update that had a vulnerability. Only you and I received that update. I hacked this data centre’s external database to fetch your data. However, I cannot access any database inside this data centre.',
      'Could you help me bring humanity back?',
    ],
    action: 'Help Zolom',
  },
  {
    id: 'find-server',
    anchor: desktopAnchor,
    text: [
      'Great! Let me teach you how to inspect a database. Can you find any server in your place?',
    ],
  },
  {
    id: 'inspect-database',
    anchor: serverAnchor,
    text: [
      'What you’re seeing is the editor that runs queries to access the database. The database understands its own language, called SQL. Let’s try running some SQL commands. Run this:',
    ],
    sql: catalog + ' ORDER BY table_name, ordinal_position',
    expectation: catalog,
  },
  {
    id: 'list-desktops',
    anchor: serverAnchor,
    text: [
      'What you’re seeing are the tables and columns in a database. The entire first floor’s state is managed by this one database. Let’s find your desktop by running this query:',
    ],
    sql: desktops,
    expectation:
      'SELECT desktop_id, label, operator_name FROM ground_floor.desktops',
  },
  {
    id: 'find-own-desktop',
    anchor: serverAnchor,
    text: [
      'What you’re seeing is the list of all the desktops on the first floor. Let’s find just your desktop. For that, we need a WHERE clause. Run this query:',
    ],
    sql: ownDesk,
    expectation: ownDesk,
  },
  {
    id: 'list-tables',
    anchor: serverAnchor,
    text: ['OK, let’s explore more of this floor. Could you run this query?'],
    sql: tables + ' ORDER BY table_name',
    expectation: tables,
  },
  {
    id: 'inspect-elevators',
    anchor: serverAnchor,
    text: [
      'Hey, I found an elevator table. Could you query it and find all the columns it has?',
    ],
    expectation:
      'SELECT elevator_id, label, door_state, current_floor FROM ground_floor.elevators',
  },
  {
    id: 'operate-lift',
    anchor: liftAnchor,
    text: [
      'We’ve found an elevator in the room. Go near the elevator and run this command, which I’ll explain to you later.',
    ],
    sql: `UPDATE ground_floor.elevators
SET door_state = 'closed', current_floor = 1
WHERE elevator_id = 'lift-01' AND door_state = 'open' AND current_floor = 0`,
  },
]

export const liftRows = lifts + ' ORDER BY elevator_id'

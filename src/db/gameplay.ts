import { PGlite } from '@electric-sql/pglite'
import schema from './migrations/gameplay/001_gameplay.sql?raw'
import groundMissions from '../floors/ground-floor/missions.sql?raw'

export type Guidance = {
  id: string
  mission: string
  title: string
  speaker: 'Anonymous' | 'Zolom'
  text: string[]
  anchor: { source: string; id: string }
  action?: string
  sql?: string
  playerParameter: boolean
  liftRange: boolean
}

export type Criterion = {
  id: string
  kind: 'action' | 'result' | 'state'
  expected?: string
  precondition?: string
  playerParameter: boolean
  liftRange: boolean
}

type Row = {
  id: string
  mission: string
  title: string
  kind: string
  speaker: string
  text: string[]
  source: string
  asset_id: string
  action_label: string | null
  suggested_sql: string | null
  expected_sql: string | null
  precondition_sql: string | null
  requires_player_parameter: boolean
  requires_lift_range: boolean
}

const kinds = ['action', 'result', 'state'] as const
const speakers = ['Anonymous', 'Zolom'] as const

function validRow(row: Row) {
  return (
    typeof row.id === 'string' &&
    typeof row.mission === 'string' &&
    typeof row.title === 'string' &&
    kinds.some((kind) => kind === row.kind) &&
    speakers.some((speaker) => speaker === row.speaker) &&
    Array.isArray(row.text) &&
    row.text.every((line) => typeof line === 'string') &&
    typeof row.source === 'string' &&
    typeof row.asset_id === 'string'
  )
}

async function loadRows(floorId: string) {
  const db = await PGlite.create()
  try {
    await db.exec(schema)
    await db.exec(groundMissions)
    const { rows } = await db.query<Row>(
      `WITH RECURSIVE ordered AS (
         SELECT mission.mission_id, 1 AS step
         FROM missions AS mission
         WHERE mission.floor_id = $1 AND mission.mission_type = 'sub'
           AND NOT EXISTS (SELECT 1 FROM unlocks WHERE unlocks_mission_id = mission.mission_id)
         UNION ALL
         SELECT unlock.unlocks_mission_id, ordered.step + 1
         FROM ordered JOIN unlocks AS unlock USING (mission_id)
       )
       SELECT ordered.mission_id AS id, parent.title AS mission, mission.title, checkpoint.kind,
              (SELECT speaker FROM dialogue WHERE mission_id = ordered.mission_id ORDER BY sort_order LIMIT 1) AS speaker,
              ARRAY(SELECT text FROM dialogue WHERE mission_id = ordered.mission_id ORDER BY sort_order) AS text,
              anchor.source, anchor.asset_id, checkpoint.action_label, checkpoint.suggested_sql,
              checkpoint.expected_sql, checkpoint.precondition_sql,
              checkpoint.requires_player_parameter, checkpoint.requires_lift_range
       FROM ordered
       JOIN missions AS mission ON mission.mission_id = ordered.mission_id
       JOIN missions AS parent ON parent.mission_id = mission.parent_mission_id
       JOIN checkpoints AS checkpoint ON checkpoint.mission_id = ordered.mission_id
       JOIN anchors AS anchor ON anchor.mission_id = ordered.mission_id
       ORDER BY ordered.step`,
      [floorId],
    )
    if (!rows.every(validRow)) throw new Error('Invalid gameplay definition')
    return rows
  } finally {
    await db.close()
  }
}

export async function loadGuidance(floorId: string): Promise<Guidance[]> {
  return (await loadRows(floorId)).map((row) => ({
    id: row.id,
    mission: row.mission,
    title: row.title,
    speaker: row.speaker as Guidance['speaker'],
    text: row.text,
    anchor: { source: row.source, id: row.asset_id },
    action: row.action_label ?? undefined,
    sql: row.suggested_sql ?? undefined,
    playerParameter: row.requires_player_parameter,
    liftRange: row.requires_lift_range,
  }))
}

export async function loadCriterion(
  floorId: string,
  missionId: string,
): Promise<Criterion | undefined> {
  const row = (await loadRows(floorId)).find((item) => item.id === missionId)
  if (!row) return undefined
  return {
    id: row.id,
    kind: row.kind as Criterion['kind'],
    expected: row.expected_sql ?? undefined,
    precondition: row.precondition_sql ?? undefined,
    playerParameter: row.requires_player_parameter,
    liftRange: row.requires_lift_range,
  }
}

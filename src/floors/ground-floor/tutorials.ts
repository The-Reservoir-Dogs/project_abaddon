export type TutorialState = {
  beat?: string
  missing: boolean
  speaking: boolean
  editorOpen: boolean
  inspecting: boolean
  atServer: boolean
  hasResults: boolean
  atLift: boolean
  explored: boolean
  missionIconVisible: boolean
}

export type Tutorial = {
  id: string
  when: (state: TutorialState) => boolean
  until?: (state: TutorialState) => boolean
  steps: { title: string; text: string; target: string }[]
}

export const tutorials: Tutorial[] = [
  {
    id: 'recovery',
    when: (state) => state.missing,
    steps: [
      {
        title: 'Edits can break things',
        text: 'Something the mission needs is gone. Reset floor puts the Ground Floor back and restarts its story.',
        target: 'dialogue',
      },
    ],
  },
  {
    id: 'dialogue',
    when: ({ beat, editorOpen }) => beat === 'desktop-message' && !editorOpen,
    steps: [
      {
        title: 'Conversations',
        text: 'Everything people say to you appears here. The name in red is who is talking.',
        target: 'dialogue',
      },
    ],
  },
  {
    id: 'action',
    when: ({ beat, editorOpen, speaking }) =>
      beat === 'desktop-message' && !editorOpen && !speaking,
    until: ({ beat, missing }) => !missing && beat !== 'desktop-message',
    steps: [
      {
        title: 'Take action',
        text: 'Press {interact} to use the action shown on screen. Try it now.',
        target: 'story-action',
      },
    ],
  },
  {
    id: 'minimap',
    when: ({ beat, editorOpen }) => beat === 'find-server' && !editorOpen,
    steps: [
      {
        title: 'Minimap',
        text: 'You are the cyan arrow. Red circles are people, and the outlines are furniture and equipment.',
        target: 'minimap',
      },
      {
        title: 'Find your target',
        text: 'The yellow diamond is where you need to go. Follow the dotted line to reach it.',
        target: 'minimap',
      },
    ],
  },
  {
    id: 'mission-icon',
    when: ({ beat, editorOpen, missionIconVisible }) =>
      beat === 'find-server' && !editorOpen && missionIconVisible,
    steps: [
      {
        title: 'Yellow mission icon',
        text: 'The yellow i marks the database server you need to reach. It appears even from a distance when the target is in view. Move closer to use it. Blue i icons mark optional nearby objects.',
        target: 'inspect-icon',
      },
    ],
  },
  {
    id: 'inspect',
    when: ({ beat, atServer }) => beat === 'find-server' && atServer,
    until: ({ beat, missing }) => !missing && beat !== 'find-server',
    steps: [
      {
        title: 'Inspect objects',
        text: 'A yellow i guides you to your current mission target, even from a distance. A blue i marks optional nearby objects. Move close and press {interact} to use a target. Here, it opens the server’s database; on other objects, it shows their row.',
        target: 'world-action',
      },
    ],
  },
  {
    id: 'move',
    when: ({ beat, editorOpen }) => beat === 'find-server' && !editorOpen,
    until: ({ explored }) => explored,
    steps: [
      {
        title: 'Follow the route',
        text: 'Move with {move} and look around with {look}. Hold {run} to run.',
        target: 'minimap',
      },
    ],
  },
  {
    id: 'editor',
    when: ({ beat, editorOpen, inspecting }) =>
      beat === 'inspect-database' && editorOpen && !inspecting,
    steps: [
      {
        title: 'SQL editor',
        text: 'Write your queries here. When Zolom gives you a query, it is filled in for you.',
        target: 'sql',
      },
      {
        title: 'Suggestions',
        text: 'These are words that can come next. Pick one to add it, or drag it into the query.',
        target: 'sql-tokens',
      },
      {
        title: 'Run it',
        text: 'Send the query with Run SQL or {submit}. Clear SQL empties the box.',
        target: 'run-query',
      },
      {
        title: 'Close and reopen',
        text: 'Close the editor with {close}. Press {open} to open it again from anywhere.',
        target: 'close-editor',
      },
    ],
  },
  {
    id: 'results',
    when: ({ beat, editorOpen, hasResults }) =>
      beat === 'list-desktops' && editorOpen && hasResults,
    steps: [
      {
        title: 'Query results',
        text: 'The answer appears here. Each line is a row, and the red headings are the columns.',
        target: 'results',
      },
      {
        title: 'Next query',
        text: 'A correct query moves the story on. Zolom’s next one is already in the editor.',
        target: 'sql',
      },
    ],
  },
  {
    id: 'parameter',
    when: ({ beat, editorOpen, inspecting }) =>
      beat === 'find-own-desktop' && editorOpen && !inspecting,
    steps: [
      {
        title: 'What is $1?',
        text: '$1 stands for a value the game fills in when the query runs. Here it is your name.',
        target: 'parameter',
      },
    ],
  },
  {
    id: 'world-data',
    when: ({ beat, atLift, editorOpen }) =>
      beat === 'operate-lift' && atLift && !editorOpen,
    steps: [
      {
        title: 'The world is data',
        text: 'Objects in this world are rows in the floor database. Change a row and the object changes with it.',
        target: 'minimap',
      },
      {
        title: 'Change the lift',
        text: 'This lift has a row too. Zolom’s command changes its floor number, so running it closes the doors and takes you there.',
        target: 'world-action',
      },
    ],
  },
]

export function nextTutorial(seen: readonly string[], state: TutorialState) {
  if (tutorials.every(({ id }) => id === 'mission-icon' || seen.includes(id)))
    return undefined
  return tutorials.find(({ id, when }) => !seen.includes(id) && when(state))
}

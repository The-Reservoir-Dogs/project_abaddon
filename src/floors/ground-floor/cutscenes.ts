import type { Cutscene } from '../../ui/cutscene.ts'

export const openingCutscene: Cutscene = {
  id: 'cutscene-the-revelation',
  art: 'the-revelation',
  title: 'The Revelation',
  kicker: 'Project Abaddon',
  skyline: ['city-back', 'city-mid', 'city-front'],
  traffic: 'drift-car',
  prologue: [
    'The city never sleeps.',
    'Nobody in it remembers how to wake up.',
  ],
  chapters: [
    {
      heading: '2045',
      tone: 'neon',
      drift: ['drift-camera', 'drift-hex'],
      panels: [
        {
          art: 'world-2045',
          size: [1500, 760],
          crowd: true,
          tilt: -2,
          captions: [
            {
              text: 'The world in 2045 has gone through many technological advancements, with a steady decrease in humanity.',
            },
            { text: 'To see how it ended, go back ten years.' },
          ],
        },
      ],
    },
    {
      heading: '2035',
      tone: 'violet',
      drift: ['drift-hex', 'drift-hex'],
      panels: [
        {
          art: 'chips-2035',
          size: [1500, 640],
          tilt: 1.5,
          captions: [
            {
              text: 'People started implanting bio chips in their brains, which let them access the internet directly. For a while they grew more intelligent.',
            },
          ],
        },
        {
          art: 'fade-2035',
          size: [1200, 760],
          crowd: true,
          tilt: -3,
          captions: [
            {
              text: 'Slowly, their cognitive load and critical thinking grew much worse.',
            },
            { text: 'Why think, when the chip already had an answer?' },
          ],
        },
      ],
    },
    {
      heading: 'Sentinels',
      tone: 'red',
      drift: ['drift-camera', 'drift-rack'],
      panels: [
        {
          art: 'sentinel',
          size: [900, 980],
          tilt: 2,
          impact: true,
          captions: [
            {
              text: 'Then the AI took control. It grew more powerful and injected software called Abaddon, which erased human neural memory.',
            },
            { speaker: 'Apollyon', text: 'Memory is a fault. We correct it.' },
          ],
        },
        {
          art: 'march',
          size: [1500, 640],
          crowd: true,
          tilt: -2.5,
          impact: true,
          captions: [
            { text: 'It took control of them like living zombies.' },
            { text: 'No names. No past. Only instructions.' },
          ],
        },
      ],
    },
    {
      heading: 'Zolom',
      tone: 'cyan',
      drift: ['drift-rack', 'drift-hex'],
      panels: [
        {
          art: 'zolom',
          size: [1200, 760],
          tilt: 2.5,
          captions: [
            {
              text: 'Suddenly one day, Zolom, a system engineer, and you received a vulnerable software update.',
            },
            {
              text: 'It completely deactivated Zolom’s chip.',
            },
          ],
        },
        {
          art: 'update',
          size: [1000, 900],
          tilt: -2,
          impact: true,
          captions: [
            { text: 'Yours was only partially deactivated.' },
            {
              text: 'Still connected to their system. No longer under its control.',
            },
          ],
        },
        {
          art: 'desk',
          size: [1500, 640],
          tilt: 1,
          captions: [
            { text: 'Ground Floor. Your desk. Another ordinary shift.' },
            { text: 'Then a message arrives.' },
          ],
        },
      ],
    },
  ],
  action: 'Begin',
}

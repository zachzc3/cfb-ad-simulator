import { CALENDAR_EVENTS } from './calendarEvents';
import { lastSeasonMargin, streak, type EventTemplate } from './eventTypes';
import { FOLLOW_UP_EVENTS } from './followUpEvents';
import { SEASON_EVENTS } from './seasonEvents';

const CORE_EVENTS: EventTemplate[] = [
  {
    id: 'portal-qb-nil',
    phases: ['offseason', 'spring'],
    from: 'Harlan Vance',
    role: 'Lead Booster, Summit Club',
    subject: 'Starting QB Eyeing the Transfer Portal',
    body: 'Word leaked that our starting quarterback has an offer from a richer rival. His rep wants a $1.5M NIL retention bump before spring practice closes.',
    category: 'nil',
    urgent: true,
    choices: [
      {
        id: 'match-offer',
        label: 'Match the $1.5M package',
        description: 'Pull from athletic reserves to lock him down and rally donors.',
        minCash: 1_500_000,
        outcomeText: 'He signed a retention deal on the spot. Fans and teammates are fired up.',
        effects: {
          cashOnHand: -1_500_000,
          nilCollectivePool: 1_500_000,
          fanMorale: 7,
          boosterSupport: 5,
          boardConfidence: -3,
        },
      },
      {
        id: 'booster-drive',
        label: 'Host an emergency donor dinner',
        description: 'Protect department cash, though it may rattle locker-room patience.',
        outcomeText: 'Boosters covered part of the gap and the QB stayed, but the drama went public.',
        effects: {
          nilCollectivePool: 750_000,
          boosterSupport: -4,
          fanMorale: 2,
          mediaReputation: -3,
        },
      },
      {
        id: 'let-walk',
        label: 'Hold the line on budget',
        description: 'Refuse the demand and trust the coaching staff to develop a backup.',
        outcomeText: 'The QB entered the portal. The Board praised your discipline, but fans are furious.',
        effects: {
          boardConfidence: 6,
          fanMorale: -10,
          boosterSupport: -7,
          coachHotSeat: 8,
        },
      },
    ],
  },
  {
    id: 'stadium-video-board',
    phases: ['offseason', 'preseason'],
    from: 'Carla Jenkins',
    role: 'VP of Facilities',
    subject: 'Jumbotron Replacement Pitch',
    body: 'Our current scoreboard keeps flickering during broadcasts. A new 4K LED board would cost $2.5M upfront but instantly elevate game-day atmosphere and recruiting optics.',
    category: 'finance',
    urgent: false,
    choices: [
      {
        id: 'approve-board',
        label: 'Fund the $2.5M upgrade',
        description: 'Pay cash now for a major stadium and fan-experience boost.',
        minCash: 2_500_000,
        outcomeText: 'The new video board looks incredible on TV. Ticket renewals surged.',
        effects: {
          cashOnHand: -2_500_000,
          stadiumGrade: 8,
          fanMorale: 6,
          mediaReputation: 4,
        },
      },
      {
        id: 'defer-board',
        label: 'Patch it and revisit next year',
        description: 'Save cash for coaching or NIL flexibility.',
        outcomeText: 'Finance is happy you preserved liquidity, though fans noticed the flicker.',
        effects: {
          boardConfidence: 3,
          fanMorale: -3,
        },
      },
    ],
  },
  {
    id: 'coach-extension-rumor',
    phases: ['spring', 'regular-season'],
    when: ({ school }) => !school.headCoach.isInterim && school.headCoach.hotSeat < 50,
    from: 'Rick Mercer',
    role: 'Head Coach Agent',
    subject: 'Quiet Inquiry About a Contract Extension',
    body: 'Another program reached out informally about our head coach. His camp would stop taking calls if we add $600K/yr and show commitment before recruits notice.',
    category: 'coach',
    urgent: true,
    choices: [
      {
        id: 'give-raise',
        label: 'Approve the $600K raise',
        description: 'Lock in stability and calm the locker room.',
        outcomeText: 'Your coach publicly reaffirmed his commitment to the program.',
        effects: {
          annualSalary: 600_000,
          cashOnHand: -600_000,
          coachHotSeat: -12,
          fanMorale: 5,
          boardConfidence: -4,
        },
      },
      {
        id: 'wait-results',
        label: 'Wait until season’s end',
        description: 'Make him earn the extension on the scoreboard.',
        outcomeText: 'The agent wasn’t thrilled, but the Board appreciates your leverage.',
        effects: {
          boardConfidence: 5,
          coachHotSeat: 6,
          mediaReputation: -2,
        },
      },
    ],
  },
  {
    id: 'compliance-leak',
    phases: ['preseason', 'regular-season'],
    from: 'Naomi Patel',
    role: 'Director of Compliance',
    subject: 'Unreported Booster Contact Flagged',
    body: 'An internal audit caught an enthusiastic booster hosting a recruit off-campus without clearance. It’s minor so far, but how we report it sets the tone.',
    category: 'compliance',
    urgent: true,
    choices: [
      {
        id: 'self-report',
        label: 'Self-report immediately',
        description: 'Take a small PR hit now to stay spotless with regulators.',
        outcomeText: 'Regulators commended your transparency and closed the case with a warning.',
        effects: {
          complianceStanding: 8,
          boardConfidence: 4,
          boosterSupport: -6,
          mediaReputation: -3,
        },
      },
      {
        id: 'quiet-warning',
        label: 'Handle internally with a warning',
        description: 'Keep donors happy, risking a tougher audit later.',
        outcomeText: 'The donor stayed quiet for now, though compliance flagged the risk in your file.',
        effects: {
          complianceStanding: -10,
          boosterSupport: 4,
          boardConfidence: -3,
        },
        followUp: { eventId: 'booster-contact-exposed', chance: 60 },
      },
    ],
  },
  {
    id: 'neutral-site-offer',
    phases: ['preseason', 'offseason'],
    from: 'Marcus Bell',
    role: 'Executive Producer, Apex Sports TV',
    subject: 'Prime-Time Neutral-Site Kickoff Offer',
    body: 'Apex Sports wants us in a nationally televised kickoff showcase. It pays $2.2M guaranteed and boosts national brand recognition, even if travel costs eat into morale.',
    category: 'media',
    urgent: false,
    choices: [
      {
        id: 'accept-tv',
        label: 'Accept the showcase',
        description: 'Grab $2.2M and prime-time exposure.',
        outcomeText: 'National pundits are finally talking about your program.',
        effects: {
          cashOnHand: 2_200_000,
          mediaReputation: 8,
          prestige: 2,
          fanMorale: -2,
        },
      },
      {
        id: 'keep-home',
        label: 'Keep the game at home',
        description: 'Reward season-ticket holders and local businesses.',
        outcomeText: 'Downtown packed out for kickoff weekend and local boosters loved it.',
        effects: {
          fanMorale: 5,
          boosterSupport: 4,
        },
      },
    ],
  },
  {
    id: 'alumni-gift',
    phases: ['spring', 'regular-season', 'postseason'],
    from: 'Dr. Elena Morales',
    role: 'University President',
    subject: 'Surprise $3M Alumni Donation',
    body: 'A grateful alum just pledged $3M to athletics — with one condition: you decide whether it goes to the general reserve, NIL collective, or the training facility.',
    category: 'booster',
    urgent: false,
    choices: [
      {
        id: 'to-cash',
        label: 'Deposit into Cash Reserves',
        description: 'Strengthen the balance sheet and Board confidence.',
        outcomeText: 'The Board praised your fiscal discipline.',
        effects: {
          cashOnHand: 3_000_000,
          boardConfidence: 6,
        },
      },
      {
        id: 'to-nil',
        label: 'Direct to NIL Collective',
        description: 'Boost roster talent and recruiting momentum right away.',
        outcomeText: 'Your staff now has real firepower heading into the next portal window.',
        effects: {
          nilCollectivePool: 3_000_000,
          fanMorale: 4,
          boosterSupport: 5,
        },
      },
      {
        id: 'to-training',
        label: 'Upgrade Training Facility',
        description: 'Improve player development and long-term prestige.',
        outcomeText: 'The new sports-science wing immediately raised your recruiting pitch.',
        effects: {
          trainingFacilityGrade: 9,
          prestige: 2,
          coachHotSeat: -4,
        },
      },
    ],
  },
  {
    id: 'midseason-heat',
    phases: ['regular-season'],
    when: (context) => streak(context) < 0,
    from: 'Harlan Vance',
    role: 'Lead Booster, Summit Club',
    subject: 'Message Boards Are Boiling Over',
    body: 'After a frustrating stretch, donors are blowing up my phone asking whether you still believe in this coaching staff. A statement from the AD office would set the narrative.',
    category: 'media',
    urgent: false,
    choices: [
      {
        id: 'back-coach',
        label: 'Issue a vote of confidence',
        description: 'Calm the locker room and buy the staff breathing room.',
        outcomeText: 'Players appreciated the backing, though impatient boosters rolled their eyes.',
        effects: {
          coachHotSeat: -10,
          boosterSupport: -4,
          mediaReputation: 2,
        },
      },
      {
        id: 'demand-results',
        label: 'Say “standards matter here”',
        description: 'Rally restless fans, but crank up pressure on the sideline.',
        outcomeText: 'Donors loved the edge. Everyone in the building knows the clock is ticking.',
        effects: {
          boosterSupport: 5,
          fanMorale: 3,
          coachHotSeat: 10,
        },
      },
    ],
  },
  {
    id: 'bowl-hospitality',
    phases: ['postseason', 'coaching-carousel'],
    when: (context) =>
      context.school.record.wins >= 6 || (lastSeasonMargin(context) ?? -1) >= 0,
    from: 'Conference Office',
    role: 'Director of Championships',
    subject: 'Postseason Branding & Media Push',
    body: 'With eyes on the offseason, we can invest $1.0M into a national marketing blitz around our program’s momentum and rising profile.',
    category: 'conference',
    urgent: false,
    choices: [
      {
        id: 'fund-blitz',
        label: 'Invest $1.0M in the blitz',
        description: 'Raise prestige, media buzz, and donor excitement heading into next year.',
        minCash: 1_000_000,
        outcomeText: 'Billboards, docuseries clips, and social buzz put your brand everywhere.',
        effects: {
          cashOnHand: -1_000_000,
          mediaReputation: 7,
          prestige: 2,
          fanMorale: 4,
        },
      },
      {
        id: 'skip-blitz',
        label: 'Save the cash for roster retention',
        description: 'Stay quiet and focus on keeping players out of the portal.',
        outcomeText: 'You kept the budget lean heading into the carousel.',
        effects: {
          boardConfidence: 3,
          nilCollectivePool: 250_000,
        },
      },
    ],
  },
  {
    id: 'donor-suite-demand',
    phases: ['offseason', 'coaching-carousel'],
    from: 'Arthur Pendelton',
    role: 'Board of Regents Chair',
    subject: 'Corporate Suite Pricing Strategy',
    body: 'Demand for luxury suites is up, but raising prices by 18% could alienate longtime blue-collar season-ticket holders.',
    category: 'finance',
    urgent: false,
    choices: [
      {
        id: 'hike-prices',
        label: 'Raise suite & club prices',
        description: 'Pull in an extra $1.8M in cash this year.',
        outcomeText: 'The luxury boxes sold out anyway and the athletic budget breathed easier.',
        effects: {
          cashOnHand: 1_800_000,
          boardConfidence: 6,
          fanMorale: -5,
        },
      },
      {
        id: 'freeze-prices',
        label: 'Freeze prices for loyalty',
        description: 'Protect atmosphere and goodwill across the stadium.',
        outcomeText: 'Local radio hailed you as a rare AD who listens to everyday fans.',
        effects: {
          fanMorale: 8,
          mediaReputation: 4,
          boardConfidence: -2,
        },
      },
    ],
  },
];

/** Events that can come up on their own. */
export const EVENT_TEMPLATES: EventTemplate[] = [
  ...CORE_EVENTS,
  ...SEASON_EVENTS,
  ...CALENDAR_EVENTS,
];

export function findFollowUp(id: string): EventTemplate | undefined {
  return FOLLOW_UP_EVENTS.find((event) => event.id === id);
}

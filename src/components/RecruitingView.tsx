import type { ReactNode } from 'react';
import {
  CLASS_YEARS,
  IMPACT_LABELS,
  MAX_TRANSFERS,
  PROGRAM_COUNT,
  RECRUITING_PLANS,
  planCost,
  projectedRank,
  type RecruitingPlan,
} from '../engine/recruiting';
import { CLASS_WEIGHTS, IMPACT_VALUE, computeTeamRating, rosterBonus } from '../engine/ratings';
import { describeStats } from '../engine/stats';
import { formatCurrency } from '../engine/state';
import type { GameState, PortalPlayer, StarPlayer } from '../types/game';

interface RecruitingViewProps {
  state: GameState;
  onFund: (plan: RecruitingPlan['id']) => void;
  onPayPlayer: (list: 'leaving' | 'available', playerId: string) => void;
}

const CLASS_NAMES = ['Freshmen', 'Sophomores', 'Juniors', 'Seniors'];

const signed = (points: number) => `${points > 0 ? '+' : ''}${points.toFixed(1)}`;

function PlayerRow({ player, children }: { player: StarPlayer; children?: ReactNode }) {
  return (
    <li className="player-row">
      <div>
        <div className="trophy-name">{player.name}</div>
        <div className="kpi-hint">
          {player.position} &middot; {CLASS_YEARS[player.year]}
        </div>
        {player.stats?.games && (
          <div className="player-stats">
            {player.stats.games} game{player.stats.games === 1 ? '' : 's'}:{' '}
            {describeStats(player.position, player.stats)}
          </div>
        )}
      </div>
      <div className="player-side">
        <span className={`status-chip ${player.impact >= 3 ? 'chip-ok' : 'chip-info'}`}>
          {IMPACT_LABELS[player.impact]}
        </span>
        {children}
      </div>
    </li>
  );
}

export function RecruitingView({ state, onFund, onPayPlayer }: RecruitingViewProps) {
  const { school } = state;
  const { roster, financials } = school;
  if (!roster) return null;
  const { portal, plan } = roster;
  const pool = financials.nilCollectivePool;
  const bonus = rosterBonus(roster);
  const chosen = RECRUITING_PLANS.find(({ id }) => id === plan);
  const transfersLeft = MAX_TRANSFERS - (portal?.signed.length ?? 0);

  const payButton = (list: 'leaving' | 'available', player: PortalPlayer) => (
    <button
      type="button"
      className="btn-ghost"
      disabled={pool < player.price || (list === 'available' && transfersLeft === 0)}
      aria-label={`${list === 'leaving' ? 'Keep' : 'Sign'} ${player.name} for ${formatCurrency(player.price)}`}
      onClick={() => onPayPlayer(list, player.id)}
    >
      {list === 'leaving' ? 'Keep' : 'Sign'} for {formatCurrency(player.price)}
    </button>
  );

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">Recruiting &amp; Roster</h1>
          <p className="page-subtitle">
            Team Rating <strong>{computeTeamRating(school)}</strong> &middot; Your roster{' '}
            {Math.abs(bonus) < 0.05 ? (
              'is about what this school usually has'
            ) : (
              <>
                {bonus > 0 ? 'adds' : 'costs'} <strong>{Math.abs(bonus).toFixed(1)}</strong> compared
                with this school&rsquo;s usual one
              </>
            )}
          </p>
        </div>
        <div className="status-chip chip-info">NIL pool: {formatCurrency(pool)}</div>
      </div>

      {portal && (
        <div className="card portal-card">
          <div className="card-title">
            <span>Transfer Portal</span>
            <span className="status-chip chip-warn">Closes when the new year starts</span>
          </div>
          <p className="inbox-body">
            Offers come out of your NIL pool. Paying from it lowers your rating a little, so a star
            can still cost too much.
          </p>
          <div className="two-col even">
            <div>
              <h2 className="portal-heading">About to leave</h2>
              {portal.leaving.length === 0 ? (
                <p className="kpi-hint">Nobody else is trying to leave.</p>
              ) : (
                <ul className="player-list">
                  {portal.leaving.map((player) => (
                    <PlayerRow key={player.id} player={player}>
                      {payButton('leaving', player)}
                    </PlayerRow>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h2 className="portal-heading">
                Available transfers ({transfersLeft} spot{transfersLeft === 1 ? '' : 's'} left)
              </h2>
              <ul className="player-list">
                {portal.signed.map((player) => (
                  <PlayerRow key={player.id} player={player}>
                    <strong>Signed</strong>
                  </PlayerRow>
                ))}
                {portal.available.map((player) => (
                  <PlayerRow key={player.id} player={player}>
                    {payButton('available', player)}
                  </PlayerRow>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="two-col even">
        <div className="card">
          <div className="card-title">
            <span>Key Players</span>
          </div>
          <ul className="player-list">
            {roster.stars.map((player) => (
              <PlayerRow key={player.id} player={player} />
            ))}
          </ul>
          <p className="kpi-hint" style={{ marginTop: 12 }}>
            Each step up, such as from key starter to star, is worth {IMPACT_VALUE} rating points.
            Seniors leave after the season. Big seasons win awards, which lift fans and media.
          </p>
        </div>

        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-title">
              <span>{state.clock.year} Signing Class</span>
              <span className="status-chip chip-info">
                On pace for No. {projectedRank(school)} of {PROGRAM_COUNT}
              </span>
            </div>
            <p className="inbox-body">
              {chosen
                ? `You paid for this year’s ${chosen.label.toLowerCase()}. The class signs when the new year starts.`
                : 'Your coach, prestige, facilities and NIL set the pace, and beating your win target helps. You can also pay for one push a year.'}
            </p>
            {!chosen && (
              <div className="choice-grid">
                {RECRUITING_PLANS.map((option) => {
                  const cost = planCost(school, option);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className="choice-btn"
                      disabled={financials.cashOnHand < cost}
                      onClick={() => onFund(option.id)}
                    >
                      <div className="choice-label">{option.label}</div>
                      <div className="choice-desc">{option.description}</div>
                      <div className="choice-tags">
                        <span className="effect-tag">-{formatCurrency(cost)} Cash</span>
                        <span className="effect-tag">{signed(option.boost)} Class quality</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card table-card">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Rank</th>
                  <th>Quality</th>
                  <th>Counts</th>
                </tr>
              </thead>
              <tbody>
                {roster.classes.map((signing, index) => (
                  <tr key={signing.year}>
                    <td>
                      {signing.year} <span className="kpi-hint">{CLASS_NAMES[index]}</span>
                    </td>
                    <td className="mono">No. {signing.rank}</td>
                    <td className="mono">
                      {Math.abs(signing.quality) < 0.05 ? 'Usual' : signed(signing.quality)}
                    </td>
                    <td className="mono">{Math.round(CLASS_WEIGHTS[index] * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

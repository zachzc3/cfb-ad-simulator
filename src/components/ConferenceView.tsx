import { Globe, Trophy } from 'lucide-react';
import {
  buildNationalRankings,
  buildStandings,
  getConferenceDirectory,
} from '../engine/league';
import { computeTeamRating, formatCurrency } from '../engine/state';
import { PlayerOfYearCard } from './PlayerOfYearCard';
import type { GameState } from '../types/game';

export function ConferenceView({ state }: { state: GameState }) {
  const { school, league, schedule, postseason } = state;
  const teamRating = computeTeamRating(school);
  const standings = buildStandings(school, teamRating, league, schedule);
  const champion = postseason?.titleGame.winner;

  const national = buildNationalRankings(school, league, schedule, postseason?.contenders);
  const playerConfRank = standings.findIndex((row) => row.isPlayer) + 1;
  const playerNational = national.find((row) => row.isPlayer);
  const top12 = national.slice(0, 12);
  const showPlayerBelow = playerNational && playerNational.rank > 12;
  const conferences = getConferenceDirectory();

  const playoffStatus =
    playerNational && playerNational.rank <= 8
      ? 'In 8-team field'
      : playerNational && playerNational.rank <= 12
        ? 'On the bubble'
        : 'Outside top 12';

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">{school.conference.name}</h1>
          <p className="page-subtitle">
            The top two teams play for the conference title. Ties go to head-to-head results among
            tied teams.
          </p>
        </div>
        <span className="status-chip chip-info">
          <Globe size={12} /> {school.conference.tier === 'power' ? 'Power League' : 'Mid-Major'} &middot;{' '}
          {formatCurrency(school.conference.annualMediaPayout)}/yr media
        </span>
      </div>

      <div className="kpi-grid">
        <div className="card">
          <div className="kpi-label">Conference Rank</div>
          <div className="kpi-value">#{playerConfRank}</div>
          <div className="kpi-hint">
            {playerConfRank <= 2 ? 'In title-game position' : `Top 2 reach the ${school.conference.shortName} title game`}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">
            <span>National Rank</span>
            <Trophy size={15} />
          </div>
          <div className="kpi-value">#{playerNational?.rank ?? '—'}</div>
          <div className="kpi-hint">{playoffStatus}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Your Team OVR</div>
          <div className="kpi-value">{teamRating}</div>
          <div className="kpi-hint">
            League avg OVR:{' '}
            {Math.round(standings.reduce((sum, r) => sum + r.rating, 0) / standings.length)}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Annual Media Deal</div>
          <div className="kpi-value">{formatCurrency(school.conference.annualMediaPayout)}</div>
          <div className="kpi-hint">{school.conference.shortName} distribution</div>
        </div>
      </div>

      <div className="two-col" style={{ marginBottom: 18 }}>
        <div className="card table-card">
          <div className="card-title" style={{ padding: '16px 16px 0' }}>
            <span>{school.conference.shortName} Standings</span>
            <span className="kpi-hint">Gold line = title game cutoff</span>
          </div>
          <table className="data-table compact">
            <thead>
              <tr>
                <th>#</th>
                <th>Team</th>
                <th>Conf</th>
                <th>Overall</th>
                <th>OVR</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((team, index) => (
                <tr
                  key={team.name}
                  className={`${team.isPlayer ? 'row-highlight' : ''}${index === 1 ? ' title-cutoff' : ''}`}
                >
                  <td className="mono">{index + 1}</td>
                  <td>
                    <span className="opp-name">{team.name}</span>
                    {team.name === champion && <span className="next-tag">Champion</span>}
                  </td>
                  <td className="mono">
                    {team.confWins}-{team.confLosses}
                  </td>
                  <td className="mono">
                    {team.wins}-{team.losses}
                  </td>
                  <td className="mono">{team.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card table-card">
          <div className="card-title" style={{ padding: '16px 16px 0' }}>
            <span>National Top 12 &amp; Playoff Watch</span>
            <span className="kpi-hint">
              {postseason ? 'Final rankings' : 'Live projection (top 8 cut)'}
            </span>
          </div>
          <table className="data-table compact">
            <thead>
              <tr>
                <th>#</th>
                <th>Program</th>
                <th>Conf</th>
                <th>Rec</th>
                <th>OVR</th>
              </tr>
            </thead>
            <tbody>
              {top12.map((team) => (
                <tr
                  key={team.name}
                  className={`${team.isPlayer ? 'row-highlight' : ''}${team.rank === 8 ? ' title-cutoff' : ''}`}
                >
                  <td className="mono">{team.rank}</td>
                  <td>
                    <span className="opp-name">{team.name}</span>
                  </td>
                  <td className="text-muted">{team.conference}</td>
                  <td className="mono">
                    {team.wins}-{team.losses}
                  </td>
                  <td className="mono">{team.rating}</td>
                </tr>
              ))}
              {showPlayerBelow && playerNational && (
                <tr className="row-highlight">
                  <td className="mono">{playerNational.rank}</td>
                  <td>
                    <span className="opp-name">{playerNational.name}</span>
                  </td>
                  <td className="text-muted">{playerNational.conference}</td>
                  <td className="mono">
                    {playerNational.wins}-{playerNational.losses}
                  </td>
                  <td className="mono">{playerNational.rating}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PlayerOfYearCard state={state} />

      <div className="card table-card">
        <div className="card-title" style={{ padding: '16px 16px 0' }}>
          <span>National Conference Landscape</span>
          <span className="kpi-hint">Win big at a mid-major to draw power-conference job offers</span>
        </div>
        <table className="data-table compact">
          <thead>
            <tr>
              <th>Conference</th>
              <th>Tier</th>
              <th>Annual Media Payout</th>
              <th>Avg Team OVR</th>
            </tr>
          </thead>
          <tbody>
            {conferences.map((conf) => (
              <tr key={conf.id} className={conf.id === school.conference.id ? 'row-highlight' : ''}>
                <td>
                  <span className="opp-name">{conf.name}</span> ({conf.shortName})
                  {conf.id === school.conference.id && <span className="next-tag">Current</span>}
                </td>
                <td>{conf.tier === 'power' ? 'Power' : 'Mid-Major'}</td>
                <td className="mono">{formatCurrency(conf.annualMediaPayout)}/yr</td>
                <td className="mono">{conf.avgRating}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

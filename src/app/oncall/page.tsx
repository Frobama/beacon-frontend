'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@apollo/client';
import { Calendar, Clock, Users } from '@/components/icons';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  LIST_TEAMS,
  ONCALL_OVERVIEW,
  type OnCallOverview,
  type Team,
} from '@/graphql/operations';
import { formatDate } from '@/lib/format';
import { initials } from '@/lib/names';

export default function OnCallPage() {
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const teamsQuery = useQuery<{ teams: Team[] }>(LIST_TEAMS);
  const teams = teamsQuery.data?.teams ?? [];
  const activeTeamId = selectedTeamId || teams[0]?.id || '';

  const overviewQuery = useQuery<{
    onCall: OnCallOverview['onCall'];
    escalationPolicies: OnCallOverview['escalationPolicies'];
    schedules: OnCallOverview['schedules'];
  }>(ONCALL_OVERVIEW, {
    variables: { teamId: activeTeamId },
    skip: !activeTeamId,
    pollInterval: 30_000,
  });

  const onCall = overviewQuery.data?.onCall ?? [];
  const policies = overviewQuery.data?.escalationPolicies ?? [];
  const schedules = overviewQuery.data?.schedules ?? [];
  const hasShifts = schedules.some((schedule) => schedule.shifts.length > 0);

  const nameForUser = (userId: string) =>
    onCall.find((person) => person.userId === userId)?.name ?? userId;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">On-call</h1>
          <p className="page-subtitle">Guardias, políticas de escalamiento y turnos del equipo.</p>
        </div>
      </div>

      <section className="card">
        <div className="toolbar">
          <div className="toolbar-left">
            <h2 className="card-title">Guardias</h2>
          </div>
          {teams.length > 0 && (
            <select
              className="select filter-select"
              aria-label="Equipo"
              value={activeTeamId}
              onChange={(event) => setSelectedTeamId(event.target.value)}
            >
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {teamsQuery.loading && !teamsQuery.data && (
          <p className="muted section-gap">Cargando equipos…</p>
        )}
        {teamsQuery.error && (
          <p className="error inline-error">
            No se pudieron cargar los equipos: {teamsQuery.error.message}
          </p>
        )}
        {!teamsQuery.loading && !teamsQuery.error && teams.length === 0 && (
          <EmptyState icon={<Users />} title="No hay equipos disponibles" />
        )}
      </section>

      {activeTeamId && (
        <>
          {overviewQuery.loading && !overviewQuery.data && (
            <section className="card" aria-hidden="true">
              <div className="oncall-grid">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="skeleton-stat" />
                ))}
              </div>
            </section>
          )}
          {overviewQuery.error && (
            <p className="error inline-error">
              No se pudo cargar la guardia: {overviewQuery.error.message}
            </p>
          )}

          {overviewQuery.data && (
            <>
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2 className="card-title">De turno ahora</h2>
                    <p className="card-subtitle">Personas que recibirán las notificaciones.</p>
                  </div>
                </div>
                {onCall.length === 0 ? (
                  <EmptyState
                    icon={<Users />}
                    title="No hay personas de turno"
                    description="Configura un calendario de turnos para este equipo."
                  />
                ) : (
                  <div className="oncall-grid">
                    {[...onCall]
                      .sort((a, b) => a.level - b.level)
                      .map((person) => (
                        <div className="person-card" key={person.userId}>
                          <span className="person-avatar" aria-hidden="true">
                            {initials(person.name || person.userId)}
                          </span>
                          <div className="person-info">
                            <span className="person-name">{person.name || person.userId}</span>
                            <span className="person-email">{person.email || person.userId}</span>
                            <span className={`level-tag level-${person.level}`}>
                              Nivel {person.level}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </section>

              <section className="card">
                <div className="card-head">
                  <div>
                    <h2 className="card-title">Política de escalamiento</h2>
                    <p className="card-subtitle">A quién se notifica y cuánto se espera en cada nivel.</p>
                  </div>
                </div>
                {policies.length === 0 ? (
                  <EmptyState
                    icon={<Clock />}
                    title="No hay políticas de escalamiento"
                    description="Define una política para escalar incidentes automáticamente."
                  />
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Política</th>
                          <th>Nivel</th>
                          <th>A quién se avisa</th>
                          <th>Minutos de espera</th>
                        </tr>
                      </thead>
                      <tbody>
                        {policies.flatMap((policy) =>
                          [...(policy.levels ?? [])]
                            .sort((a, b) => a.level - b.level)
                            .map((level) => (
                              <tr key={`${policy.id}-${level.level}`}>
                                <td>{policy.name}</td>
                                <td>
                                  <span className={`level-tag level-${level.level}`}>
                                    Nivel {level.level}
                                  </span>
                                </td>
                                <td>
                                  {(level.userIds ?? []).length === 0
                                    ? 'Quien esté de turno según el calendario'
                                    : (level.userIds ?? [])
                                        .map((userId) => nameForUser(userId))
                                        .join(', ')}
                                </td>
                                <td className="cell-muted">{level.waitMinutes} min</td>
                              </tr>
                            )),
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="card">
                <div className="card-head">
                  <div>
                    <h2 className="card-title">Turnos</h2>
                    <p className="card-subtitle">Calendario de guardias configurado.</p>
                  </div>
                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                    <Calendar style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {schedules.length} calendarios
                  </span>
                </div>
                {!hasShifts ? (
                  <EmptyState
                    icon={<Calendar />}
                    title="No hay turnos configurados"
                    description="Agrega turnos al calendario para cubrir la guardia."
                  />
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Calendario</th>
                          <th>Persona</th>
                          <th>Desde</th>
                          <th>Hasta</th>
                        </tr>
                      </thead>
                      <tbody>
                        {schedules.flatMap((schedule) =>
                          schedule.shifts.map((shift) => {
                            const start = new Date(shift.startsAt).getTime();
                            const end = new Date(shift.endsAt).getTime();
                            const current = now >= start && now <= end;
                            return (
                              <tr
                                className={current ? 'current' : undefined}
                                key={`${schedule.id}-${shift.userId}-${shift.startsAt}`}
                              >
                                <td>{schedule.name}</td>
                                <td>
                                  <span className="assignee">
                                    <span className="avatar" aria-hidden="true">
                                      {initials(nameForUser(shift.userId))}
                                    </span>
                                    {nameForUser(shift.userId)}
                                  </span>
                                  {current && <span className="now-tag">Ahora</span>}
                                </td>
                                <td className="cell-muted">{formatDate(shift.startsAt)}</td>
                                <td className="cell-muted">{formatDate(shift.endsAt)}</td>
                              </tr>
                            );
                          }),
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
